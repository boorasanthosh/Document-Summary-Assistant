/*
  # Document Summary Assistant Database Schema

  1. New Tables
    - `documents`
      - `id` (uuid, primary key) - Unique identifier for each document
      - `user_id` (uuid) - Reference to authenticated user (for future auth implementation)
      - `filename` (text) - Original filename of the uploaded document
      - `file_type` (text) - Type of file (pdf, image)
      - `file_url` (text) - Storage URL for the uploaded file
      - `extracted_text` (text) - Full text extracted from the document
      - `short_summary` (text) - Short summary of the document
      - `medium_summary` (text) - Medium length summary
      - `long_summary` (text) - Long/detailed summary
      - `status` (text) - Processing status (uploading, processing, completed, failed)
      - `error_message` (text) - Error message if processing failed
      - `created_at` (timestamptz) - Timestamp when document was created
      - `updated_at` (timestamptz) - Timestamp when document was last updated
      
  2. Storage
    - Create storage bucket for document files
    
  3. Security
    - Enable RLS on `documents` table
    - Add policies for public access (since auth is not implemented yet)
    - Storage bucket policies for public upload and access

  4. Important Notes
    - For MVP, we're allowing public access to simplify development
    - User authentication can be added later with minimal changes
    - Status field tracks document processing lifecycle
*/

CREATE TABLE IF NOT EXISTS documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  filename text NOT NULL,
  file_type text NOT NULL,
  file_url text NOT NULL,
  extracted_text text,
  short_summary text,
  medium_summary text,
  long_summary text,
  status text NOT NULL DEFAULT 'uploading',
  error_message text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read access"
  ON documents FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Allow public insert access"
  ON documents FOR INSERT
  TO public
  WITH CHECK (true);

CREATE POLICY "Allow public update access"
  ON documents FOR UPDATE
  TO public
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow public delete access"
  ON documents FOR DELETE
  TO public
  USING (true);

INSERT INTO storage.buckets (id, name, public)
VALUES ('documents', 'documents', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Allow public upload"
  ON storage.objects FOR INSERT
  TO public
  WITH CHECK (bucket_id = 'documents');

CREATE POLICY "Allow public read"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'documents');

CREATE POLICY "Allow public delete"
  ON storage.objects FOR DELETE
  TO public
  USING (bucket_id = 'documents');
