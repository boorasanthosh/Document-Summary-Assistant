import { useState, useEffect } from 'react';
import { supabase, Document } from './lib/supabase';
import { DocumentUpload } from './components/DocumentUpload';
import { DocumentList } from './components/DocumentList';
import { SummaryDisplay } from './components/SummaryDisplay';
import { FileText } from 'lucide-react';

function App() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [selectedDocument, setSelectedDocument] = useState<Document | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadDocuments();
    subscribeToChanges();
  }, []);

  const loadDocuments = async () => {
    try {
      const { data, error } = await supabase
        .from('documents')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setDocuments(data || []);
    } catch (error) {
      console.error('Error loading documents:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const subscribeToChanges = () => {
    const channel = supabase
      .channel('documents-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'documents',
        },
        () => {
          loadDocuments();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  };

  const handleUpload = async (file: File) => {
    setIsUploading(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('documents')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from('documents')
        .getPublicUrl(filePath);

      const fileType = file.type.startsWith('image/') ? 'image' : 'pdf';

      const { data: docData, error: insertError } = await supabase
        .from('documents')
        .insert({
          filename: file.name,
          file_type: fileType,
          file_url: urlData.publicUrl,
          status: 'processing',
        })
        .select()
        .single();

      if (insertError) throw insertError;

      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/process-document`;
      fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          documentId: docData.id,
          fileUrl: urlData.publicUrl,
          fileType,
        }),
      }).catch((error) => {
        console.error('Error triggering document processing:', error);
      });

    } catch (error) {
      console.error('Error uploading document:', error);
      alert('Failed to upload document. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteDocument = async (id: string) => {
    try {
      const doc = documents.find((d) => d.id === id);
      if (!doc) return;

      const fileName = doc.file_url.split('/').pop();
      if (fileName) {
        await supabase.storage.from('documents').remove([fileName]);
      }

      const { error } = await supabase
        .from('documents')
        .delete()
        .eq('id', id);

      if (error) throw error;

      if (selectedDocument?.id === id) {
        setSelectedDocument(null);
      }
    } catch (error) {
      console.error('Error deleting document:', error);
      alert('Failed to delete document.');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center space-x-3">
            <FileText className="w-8 h-8 text-blue-600" />
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Document Summary Assistant
              </h1>
              <p className="text-sm text-gray-600 mt-1">
                Upload documents to generate intelligent summaries
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-1 space-y-6">
            <DocumentUpload onUpload={handleUpload} isUploading={isUploading} />

            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">
                Your Documents
              </h2>
              {isLoading ? (
                <div className="text-center py-8 text-gray-500">
                  Loading documents...
                </div>
              ) : (
                <DocumentList
                  documents={documents}
                  onSelectDocument={setSelectedDocument}
                  onDeleteDocument={handleDeleteDocument}
                  selectedDocumentId={selectedDocument?.id}
                />
              )}
            </div>
          </div>

          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8">
              {selectedDocument ? (
                <SummaryDisplay document={selectedDocument} />
              ) : (
                <div className="text-center py-20 text-gray-500">
                  <FileText className="w-20 h-20 mx-auto mb-4 text-gray-300" />
                  <p className="text-xl font-medium">No document selected</p>
                  <p className="text-sm mt-2">
                    Upload a document or select one from your list
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
