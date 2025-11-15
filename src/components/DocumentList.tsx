import { FileText, Loader, AlertCircle, Trash2 } from 'lucide-react';
import { Document } from '../lib/supabase';

interface DocumentListProps {
  documents: Document[];
  onSelectDocument: (doc: Document) => void;
  onDeleteDocument: (id: string) => void;
  selectedDocumentId?: string;
}

export function DocumentList({
  documents,
  onSelectDocument,
  onDeleteDocument,
  selectedDocumentId,
}: DocumentListProps) {
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusIcon = (status: Document['status']) => {
    switch (status) {
      case 'uploading':
      case 'processing':
        return <Loader className="w-4 h-4 text-blue-500 animate-spin" />;
      case 'failed':
        return <AlertCircle className="w-4 h-4 text-red-500" />;
      case 'completed':
        return <FileText className="w-4 h-4 text-green-500" />;
    }
  };

  if (documents.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        <FileText className="w-16 h-16 mx-auto mb-4 text-gray-300" />
        <p className="text-lg">No documents yet</p>
        <p className="text-sm">Upload a document to get started</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {documents.map((doc) => (
        <div
          key={doc.id}
          className={`p-4 rounded-lg border cursor-pointer transition-all ${
            selectedDocumentId === doc.id
              ? 'border-blue-500 bg-blue-50'
              : 'border-gray-200 bg-white hover:border-gray-300'
          }`}
          onClick={() => onSelectDocument(doc)}
        >
          <div className="flex items-start justify-between">
            <div className="flex items-start space-x-3 flex-1 min-w-0">
              {getStatusIcon(doc.status)}
              <div className="flex-1 min-w-0">
                <p className="font-medium text-gray-900 truncate">
                  {doc.filename}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  {formatDate(doc.created_at)}
                </p>
                {doc.status === 'failed' && doc.error_message && (
                  <p className="text-xs text-red-600 mt-1">
                    {doc.error_message}
                  </p>
                )}
              </div>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDeleteDocument(doc.id);
              }}
              className="ml-2 p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
