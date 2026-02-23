
# Fix Creative Radar: Thumbnails and Video Player

## Problem
1. **Thumbnails not showing**: The frontend `upgradeThumbResolution` regex replaces `p64x64` with `p720x720` in Meta CDN URLs. Meta's CDN rejects the altered resolution, returning broken images -- so nothing displays.
2. **Video player empty in modal**: The `video_source_url` column is NULL for all 1302 video ads because the edge function never fetches it. Without a video URL, the modal shows nothing.
3. **Missing image_url**: Only 36 of 1897 records have `image_url` populated.

## Root Cause
The edge function requests `creative{thumbnail_url,video_id,image_url}` as nested fields but:
- Never calls `GET /<VIDEO_ID>?fields=source,picture` to get the actual video URL and high-res thumbnail (as the PDF instructs)
- The frontend then breaks the only available URL (thumbnail) by altering its resolution parameter

## Plan

### Step 1: Fix Frontend (immediate thumbnail display)
**File: `src/hooks/useCreativeRadar.ts`**
- Remove the `upgradeThumbResolution` function entirely
- Use thumbnail URLs as-is from the database (the 64x64 thumbnails will display small but at least they'll show)
- This fixes the card thumbnails immediately

### Step 2: Update Edge Function to fetch video source and high-res picture
**File: `supabase/functions/sync-meta-ads-creatives/index.ts`**

Following the PDF guidance, after collecting all ads with `video_id`:
1. Collect unique `video_id` values from video ads
2. Batch-fetch `GET /<VIDEO_ID>?fields=source,picture` for each video (with concurrency limit of 5 at a time to avoid timeouts)
3. Store `source` as `video_source_url` and `picture` as a high-res thumbnail
4. Add a timeout guard (max 20 seconds for video fetching) to prevent function-level timeouts
5. Request `thumbnail_width=720` in the main creative fields request for natively higher-res thumbnails

### Step 3: Update CreativeMediaContent for better fallback
**File: `src/components/creative/CreativeMediaContent.tsx`**
- For video ads with `video_source_url`: show native HTML5 video player (already implemented)
- For video ads without `video_source_url`: show thumbnail with play overlay and message (already implemented, will now work since URLs are no longer broken)
- For image/carousel ads: show `image_url` or `thumbnail_url` (already implemented)

## Technical Details

### Edge Function Video Fetch (new logic)
```typescript
// Collect video IDs
const videoIds = new Set<string>();
for (const [, adInfo] of adInfoMap) {
  if (adInfo.video_id) videoIds.add(adInfo.video_id);
}

// Batch fetch video source and picture (max 5 concurrent)
const videoDataMap = new Map();
const videoIdArray = Array.from(videoIds);
for (let i = 0; i < videoIdArray.length; i += 5) {
  const batch = videoIdArray.slice(i, i + 5);
  const results = await Promise.allSettled(
    batch.map(async (vid) => {
      const res = await fetch(
        `https://graph.facebook.com/v21.0/${vid}?fields=source,picture&access_token=${accessToken}`
      );
      const json = await res.json();
      return { id: vid, source: json.source, picture: json.picture };
    })
  );
  for (const r of results) {
    if (r.status === "fulfilled" && r.value) {
      videoDataMap.set(r.value.id, r.value);
    }
  }
}

// Then map video data back to adInfoMap entries
```

### Impact
- Card thumbnails will show immediately (step 1)
- After a re-sync, video ads will have native player in modal
- Video thumbnails will be high-res from the `picture` field
