import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const { documentId, fileUrl, fileType } = await req.json();

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    let extractedText = '';

    if (fileType === 'pdf') {
      const response = await fetch(fileUrl);
      const arrayBuffer = await response.arrayBuffer();
      
      const formData = new FormData();
      formData.append('file', new Blob([arrayBuffer], { type: 'application/pdf' }));
      
      const ocrResponse = await fetch('https://api.ocr.space/parse/image', {
        method: 'POST',
        headers: {
          'apikey': 'K87899142388957',
        },
        body: formData,
      });

      const ocrResult = await ocrResponse.json();
      
      if (ocrResult.ParsedResults && ocrResult.ParsedResults[0]) {
        extractedText = ocrResult.ParsedResults[0].ParsedText || '';
      }
    } else if (fileType === 'image') {
      const ocrResponse = await fetch(`https://api.ocr.space/parse/imageurl?apikey=K87899142388957&url=${encodeURIComponent(fileUrl)}`);
      const ocrResult = await ocrResponse.json();
      
      if (ocrResult.ParsedResults && ocrResult.ParsedResults[0]) {
        extractedText = ocrResult.ParsedResults[0].ParsedText || '';
      }
    }

    if (!extractedText || extractedText.trim().length === 0) {
      await supabase
        .from('documents')
        .update({
          status: 'failed',
          error_message: 'Could not extract text from document',
          updated_at: new Date().toISOString(),
        })
        .eq('id', documentId);

      return new Response(
        JSON.stringify({ error: 'Text extraction failed' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    await supabase
      .from('documents')
      .update({
        extracted_text: extractedText,
        updated_at: new Date().toISOString(),
      })
      .eq('id', documentId);

    const summaryUrl = `${supabaseUrl}/functions/v1/generate-summary`;
    await fetch(summaryUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${supabaseKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        documentId,
        extractedText,
      }),
    });

    return new Response(
      JSON.stringify({ success: true }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Error processing document:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});