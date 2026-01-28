import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Search, Sparkles, ChevronDown, ChevronUp, Star, AlertCircle, CheckCircle, Lightbulb, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface ProfileAnalysis {
  score: number;
  bio: {
    score: number;
    analysis: string;
    suggestions: string[];
  };
  highlights: {
    score: number;
    analysis: string;
    suggestions: string[];
  };
  feed: {
    score: number;
    consistency: string;
    suggestions: string[];
  };
  overallSuggestions: string[];
}

export function SocialProfileAnalyzer() {
  const [profileUrl, setProfileUrl] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<ProfileAnalysis | null>(null);
  const [isExpanded, setIsExpanded] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const handleAnalyze = async () => {
    if (!profileUrl.trim()) {
      toast.error("Digite a URL do perfil do Instagram");
      return;
    }

    // Basic URL validation
    const instagramPattern = /(?:https?:\/\/)?(?:www\.)?instagram\.com\/([a-zA-Z0-9_.]+)\/?/;
    if (!instagramPattern.test(profileUrl)) {
      toast.error("URL inválida. Use o formato: instagram.com/usuario");
      return;
    }

    setIsAnalyzing(true);
    setError(null);
    setAnalysis(null);

    try {
      const { data, error: fnError } = await supabase.functions.invoke("analyze-instagram-profile", {
        body: { profileUrl: profileUrl.trim() },
      });

      if (fnError) {
        throw new Error(fnError.message);
      }

      if (data?.error) {
        throw new Error(data.error);
      }

      if (data?.analysis) {
        setAnalysis(data.analysis);
        setIsExpanded(true);
        toast.success("Análise concluída!");
      }
    } catch (err) {
      console.error("Error analyzing profile:", err);
      const message = err instanceof Error ? err.message : "Erro ao analisar perfil";
      setError(message);
      toast.error(message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 8) return "text-emerald-400";
    if (score >= 6) return "text-amber-400";
    return "text-red-400";
  };

  const getScoreBg = (score: number) => {
    if (score >= 8) return "bg-emerald-500/15 border-emerald-500/30";
    if (score >= 6) return "bg-amber-500/15 border-amber-500/30";
    return "bg-red-500/15 border-red-500/30";
  };

  return (
    <Card className="glass-card">
      <CardHeader className="pb-3 pt-4 px-5">
        <CardTitle className="text-base font-medium flex items-center gap-2 text-foreground/90">
          <Sparkles className="h-4 w-4 text-pink-400" />
          Analisar Perfil com IA
        </CardTitle>
        <p className="text-xs text-foreground/50 mt-1">
          Cole o link do perfil para uma análise senior de mídias sociais
        </p>
      </CardHeader>
      
      <CardContent className="px-5 pb-5 space-y-4">
        {/* Input Section */}
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-foreground/40" />
            <Input
              placeholder="instagram.com/exemplo"
              value={profileUrl}
              onChange={(e) => setProfileUrl(e.target.value)}
              className="pl-9 bg-muted/30 border-border/50"
              onKeyDown={(e) => e.key === "Enter" && handleAnalyze()}
            />
          </div>
          <Button 
            onClick={handleAnalyze} 
            disabled={isAnalyzing || !profileUrl.trim()}
            className="bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600"
          >
            {isAnalyzing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              "Analisar"
            )}
          </Button>
        </div>

        {/* Error State */}
        {error && (
          <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30">
            <div className="flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-red-400 mt-0.5" />
              <p className="text-xs text-red-400">{error}</p>
            </div>
          </div>
        )}

        {/* Loading State */}
        {isAnalyzing && (
          <div className="py-8 flex flex-col items-center justify-center">
            <Loader2 className="h-8 w-8 text-pink-400 animate-spin mb-3" />
            <p className="text-sm text-foreground/60">Analisando perfil...</p>
            <p className="text-xs text-foreground/40 mt-1">Isso pode levar alguns segundos</p>
          </div>
        )}

        {/* Analysis Results */}
        {analysis && !isAnalyzing && (
          <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
            <CollapsibleTrigger asChild>
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border/50 cursor-pointer hover:bg-muted/50 transition-colors">
                <div className="flex items-center gap-3">
                  <div className={cn("p-2 rounded-lg border", getScoreBg(analysis.score))}>
                    <Star className={cn("h-5 w-5", getScoreColor(analysis.score))} />
                  </div>
                  <div>
                    <span className="text-sm font-medium text-foreground">Nota Geral</span>
                    <div className="flex items-center gap-1.5">
                      <span className={cn("text-2xl font-bold tabular-nums", getScoreColor(analysis.score))}>
                        {analysis.score.toFixed(1)}
                      </span>
                      <span className="text-sm text-foreground/40">/10</span>
                    </div>
                  </div>
                </div>
                {isExpanded ? (
                  <ChevronUp className="h-5 w-5 text-foreground/40" />
                ) : (
                  <ChevronDown className="h-5 w-5 text-foreground/40" />
                )}
              </div>
            </CollapsibleTrigger>

            <CollapsibleContent className="space-y-3 mt-3">
              {/* Bio Analysis */}
              <div className="p-3 rounded-lg bg-card/50 border border-border/30">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-foreground/70">Bio & CTA</span>
                  <Badge variant="outline" className={cn("text-[10px]", getScoreBg(analysis.bio.score))}>
                    <span className={getScoreColor(analysis.bio.score)}>{analysis.bio.score}/10</span>
                  </Badge>
                </div>
                <p className="text-xs text-foreground/60 leading-relaxed mb-2">
                  {analysis.bio.analysis}
                </p>
                {analysis.bio.suggestions.length > 0 && (
                  <div className="space-y-1">
                    {analysis.bio.suggestions.map((suggestion, i) => (
                      <div key={i} className="flex items-start gap-1.5">
                        <Lightbulb className="h-3 w-3 text-amber-400 mt-0.5 flex-shrink-0" />
                        <span className="text-[10px] text-foreground/50">{suggestion}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Highlights Analysis */}
              <div className="p-3 rounded-lg bg-card/50 border border-border/30">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-foreground/70">Destaques</span>
                  <Badge variant="outline" className={cn("text-[10px]", getScoreBg(analysis.highlights.score))}>
                    <span className={getScoreColor(analysis.highlights.score)}>{analysis.highlights.score}/10</span>
                  </Badge>
                </div>
                <p className="text-xs text-foreground/60 leading-relaxed mb-2">
                  {analysis.highlights.analysis}
                </p>
                {analysis.highlights.suggestions.length > 0 && (
                  <div className="space-y-1">
                    {analysis.highlights.suggestions.map((suggestion, i) => (
                      <div key={i} className="flex items-start gap-1.5">
                        <Lightbulb className="h-3 w-3 text-amber-400 mt-0.5 flex-shrink-0" />
                        <span className="text-[10px] text-foreground/50">{suggestion}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Feed Analysis */}
              <div className="p-3 rounded-lg bg-card/50 border border-border/30">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-foreground/70">Feed Visual</span>
                  <Badge variant="outline" className={cn("text-[10px]", getScoreBg(analysis.feed.score))}>
                    <span className={getScoreColor(analysis.feed.score)}>{analysis.feed.score}/10</span>
                  </Badge>
                </div>
                <p className="text-xs text-foreground/60 leading-relaxed mb-1">
                  {analysis.feed.consistency}
                </p>
                {analysis.feed.suggestions.length > 0 && (
                  <div className="space-y-1 mt-2">
                    {analysis.feed.suggestions.map((suggestion, i) => (
                      <div key={i} className="flex items-start gap-1.5">
                        <Lightbulb className="h-3 w-3 text-amber-400 mt-0.5 flex-shrink-0" />
                        <span className="text-[10px] text-foreground/50">{suggestion}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Overall Suggestions */}
              {analysis.overallSuggestions.length > 0 && (
                <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
                  <div className="flex items-center gap-2 mb-2">
                    <CheckCircle className="h-4 w-4 text-primary" />
                    <span className="text-xs font-medium text-foreground/80">Próximos Passos</span>
                  </div>
                  <div className="space-y-1.5">
                    {analysis.overallSuggestions.map((suggestion, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <span className="text-xs text-primary font-medium">{i + 1}.</span>
                        <span className="text-xs text-foreground/60">{suggestion}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CollapsibleContent>
          </Collapsible>
        )}

        {/* Empty State */}
        {!analysis && !isAnalyzing && !error && (
          <div className="py-6 flex flex-col items-center justify-center text-center">
            <div className="p-3 rounded-full bg-pink-500/10 mb-3">
              <Sparkles className="h-6 w-6 text-pink-400" />
            </div>
            <p className="text-sm text-foreground/60">
              Análise completa do perfil
            </p>
            <p className="text-xs text-foreground/40 mt-1">
              Bio, destaques, feed visual e sugestões de melhoria
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
