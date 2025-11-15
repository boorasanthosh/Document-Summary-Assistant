import { useState } from 'react';
import { Document } from '../lib/supabase';
import { FileText, Loader } from 'lucide-react';

interface SummaryDisplayProps {
  document: Document;
}

type SummaryLength = 'short' | 'medium' | 'long';

export function SummaryDisplay({ document }: SummaryDisplayProps) {
  const [selectedLength, setSelectedLength] = useState<SummaryLength>('medium');

  if (document.status === 'processing') {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-gray-500">
        <Loader className="w-12 h-12 animate-spin mb-4" />
        <p className="text-lg">Processing document...</p>
        <p className="text-sm">Extracting text and generating summaries</p>
      </div>
    );
  }

  if (document.status === 'failed') {
    return (
      <div className="text-center py-12 text-red-600">
        <p className="text-lg font-medium">Processing failed</p>
        <p className="text-sm mt-2">{document.error_message}</p>
      </div>
    );
  }

  if (document.status !== 'completed') {
    return (
      <div className="text-center py-12 text-gray-500">
        <FileText className="w-16 h-16 mx-auto mb-4 text-gray-300" />
        <p className="text-lg">Document is being uploaded</p>
      </div>
    );
  }

  const summaryContent = {
    short: document.short_summary,
    medium: document.medium_summary,
    long: document.long_summary,
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900 mb-2">
          {document.filename}
        </h2>
        <p className="text-sm text-gray-500">
          Uploaded on {new Date(document.created_at).toLocaleDateString()}
        </p>
      </div>

      <div className="flex space-x-2 border-b border-gray-200">
        {(['short', 'medium', 'long'] as SummaryLength[]).map((length) => (
          <button
            key={length}
            onClick={() => setSelectedLength(length)}
            className={`px-4 py-2 font-medium capitalize transition-colors ${
              selectedLength === length
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {length}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">
          Summary ({selectedLength})
        </h3>
        <div className="prose max-w-none text-gray-700 leading-relaxed whitespace-pre-wrap">
          {summaryContent[selectedLength] || 'No summary available'}
        </div>
      </div>

      {document.extracted_text && (
        <details className="bg-gray-50 rounded-lg border border-gray-200 p-6">
          <summary className="text-lg font-semibold text-gray-900 cursor-pointer">
            Full Extracted Text
          </summary>
          <div className="mt-4 text-sm text-gray-700 leading-relaxed whitespace-pre-wrap max-h-96 overflow-y-auto">
            {document.extracted_text}
          </div>
        </details>
      )}
    </div>
  );
}
