import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

interface SummaryRequest {
  documentId: string;
  extractedText: string;
}

async function generateSummary(text: string, maxLength: number): Promise<string> {
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
  
  if (sentences.length === 0) {
    return 'No content available for summarization.';
  }

  const words = text.split(/\s+/);
  const totalWords = words.length;

  if (totalWords <= maxLength) {
    return text.trim();
  }

  const wordFrequency = new Map<string, number>();
  const stopWords = new Set(['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from', 'as', 'is', 'was', 'are', 'were', 'been', 'be', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'should', 'could', 'may', 'might', 'must', 'can', 'this', 'that', 'these', 'those', 'i', 'you', 'he', 'she', 'it', 'we', 'they', 'what', 'which', 'who', 'when', 'where', 'why', 'how']);

  words.forEach(word => {
    const cleanWord = word.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (cleanWord.length > 3 && !stopWords.has(cleanWord)) {
      wordFrequency.set(cleanWord, (wordFrequency.get(cleanWord) || 0) + 1);
    }
  });

  const sentenceScores = sentences.map((sentence, index) => {
    const sentenceWords = sentence.toLowerCase().split(/\s+/);
    let score = 0;
    
    sentenceWords.forEach(word => {
      const cleanWord = word.replace(/[^a-z0-9]/g, '');
      score += wordFrequency.get(cleanWord) || 0;
    });

    const positionWeight = 1 - (index / sentences.length) * 0.3;
    score *= positionWeight;

    return { sentence: sentence.trim(), score, index };
  });

  sentenceScores.sort((a, b) => b.score - a.score);

  const targetSentences = Math.max(1, Math.ceil(sentences.length * (maxLength / totalWords)));
  const topSentences = sentenceScores
    .slice(0, targetSentences)
    .sort((a, b) => a.index - b.index);

  let summary = topSentences.map(s => s.sentence).join('. ');
  
  if (!summary.endsWith('.') && !summary.endsWith('!') && !summary.endsWith('?')) {
    summary += '.';
  }

  return summary;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const { documentId, extractedText }: SummaryRequest = await req.json();

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const cleanText = extractedText.trim();

    if (!cleanText) {
      await supabase
        .from('documents')
        .update({
          status: 'failed',
          error_message: 'No text content found',
          updated_at: new Date().toISOString(),
        })
        .eq('id', documentId);

      return new Response(
        JSON.stringify({ error: 'No text content' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const shortSummary = await generateSummary(cleanText, 100);
    const mediumSummary = await generateSummary(cleanText, 250);
    const longSummary = await generateSummary(cleanText, 500);

    await supabase
      .from('documents')
      .update({
        short_summary: shortSummary,
        medium_summary: mediumSummary,
        long_summary: longSummary,
        status: 'completed',
        updated_at: new Date().toISOString(),
      })
      .eq('id', documentId);

    return new Response(
      JSON.stringify({ success: true }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Error generating summary:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});