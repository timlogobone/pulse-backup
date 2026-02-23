

# Fix Video Embed Layout in Modal

## Problem
The Facebook embed URL (`/video/embed?video_id=...`) renders its own toolbar and internal padding, causing:
- White space on top when the modal opens
- Video content getting cropped/cut off when playing
- The iframe content has its own aspect ratio handling that conflicts with the container

## Solution

Two-part fix:

### 1. Switch to Modern Facebook Video Plugin URL (Edge Function)
**File: `supabase/functions/sync-meta-ads-creatives/index.ts`**

Replace the old embed format:
```
https://www.facebook.com/video/embed?video_id=XXX
```
With the modern plugins format which has no toolbar/chrome:
```
https://www.facebook.com/plugins/video.php?href=https://www.facebook.com/facebook/videos/XXX/&show_text=false&autoplay=false
```

This renders a clean, borderless video player without the floating toolbar that was causing the white space.

### 2. Fix Modal Layout for Iframe Videos (Frontend)
**File: `src/components/creative/CreativeMediaContent.tsx`**

For the `fillContainer` (modal) case with Facebook embeds:
- Use `w-full h-full` on both the container and iframe
- Remove `absolute inset-0` positioning which was causing sizing conflicts
- Ensure the iframe stretches naturally within the flex container

For the card view (non-fillContainer):
- Keep the padding-bottom approach but use 9:16 ratio (`padding-bottom: 177.78%`) since most Meta ads are vertical videos

### Technical Details

Edge function change (line ~355):
```typescript
// Before
adInfo.video_source_url = `https://www.facebook.com/video/embed?video_id=${adInfo.video_id}`;

// After  
adInfo.video_source_url = `https://www.facebook.com/plugins/video.php?href=https://www.facebook.com/facebook/videos/${adInfo.video_id}/&show_text=false&autoplay=false`;
```

Frontend change - simplified iframe rendering for modal:
```tsx
if (isFacebookEmbed && fillContainer) {
  return (
    <div className="w-full h-full bg-black">
      <iframe
        src={creative.video_source_url}
        className="w-full h-full border-0"
        allow="autoplay; fullscreen"
        allowFullScreen
        scrolling="no"
        style={{ overflow: 'hidden' }}
      />
    </div>
  );
}
```

Update the detection to match the new URL format:
```typescript
const isFacebookEmbed = isVideo && (
  creative.video_source_url?.includes("facebook.com/video/embed") ||
  creative.video_source_url?.includes("facebook.com/plugins/video")
);
```

### After Implementation
A re-sync will be needed to update the embed URLs in the database from the old format to the new plugins format. Existing records will continue to work since the detection covers both URL patterns.

