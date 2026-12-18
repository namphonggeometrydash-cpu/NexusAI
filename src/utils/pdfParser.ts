import { SourceFileType } from '../types/chat';

export interface ParsedFileResult {
  title: string;
  type: SourceFileType;
  content: string;
  pageCount?: number;
}

function inferType(filename: string): SourceFileType {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.pdf')) return 'pdf';
  if (lower.endsWith('.md') || lower.endsWith('.markdown')) return 'md';
  if (lower.endsWith('.csv')) return 'csv';
  if (lower.endsWith('.json')) return 'json';
  return 'txt';
}

export async function parseSourceFile(file: File): Promise<ParsedFileResult> {
  const type = inferType(file.name);

  if (type === 'pdf') {
    const pdfjsLib = await import('pdfjs-dist');
    const workerModule = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerModule.default;

    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
    const pdf = await loadingTask.promise;

    const pageTexts: string[] = [];
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();
      const strings = textContent.items
        .map((item) => ('str' in item ? item.str : ''))
        .filter(Boolean);
      const joined = strings.join(' ').replace(/\s+/g, ' ').trim();
      if (joined) {
        pageTexts.push(`[Page ${pageNum}]\n${joined}`);
      }
    }

    const content = pageTexts.join('\n\n').trim();
    if (!content) {
      throw new Error(
        'This PDF appears to be scanned/image-only with no extractable text layer. Try OCR or paste text directly.'
      );
    }

    return {
      title: file.name,
      type: 'pdf',
      content,
      pageCount: pdf.numPages,
    };
  }

  const text = await file.text();
  if (!text.trim()) {
    throw new Error(`"${file.name}" is empty.`);
  }

  return {
    title: file.name,
    type,
    content: text,
  };
}
