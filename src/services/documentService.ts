import { ProjectDocument } from '../types';
import IframeService from './iframeService';
import { logger } from '../utils/logger';

// Type definitions for lazy-loaded modules
type PDFJSLib = typeof import('pdfjs-dist');
type MammothLib = typeof import('mammoth');

// Lazy load heavy dependencies with proper types
let pdfjsLib: PDFJSLib | null = null;
let mammoth: MammothLib | null = null;

class DocumentService {
  private static readonly MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
  private static readonly ALLOWED_TYPES = [
    'application/pdf',
    'text/plain',
    'text/markdown',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ];

  // Lazy load PDF.js only when needed
  private static async loadPdfJs(): Promise<PDFJSLib> {
    if (!pdfjsLib) {
      pdfjsLib = await import('pdfjs-dist');
      pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;
    }
    return pdfjsLib;
  }

  // Lazy load mammoth only when needed
  private static async loadMammoth(): Promise<MammothLib> {
    if (!mammoth) {
      mammoth = await import('mammoth');
    }
    return mammoth;
  }

  static async uploadDocument(
    file: File,
    projectCode: string
  ): Promise<ProjectDocument> {
    // Validate file
    this.validateFile(file);

    // Extract text content
    const content = await this.extractTextContent(file);

    // Generate summary (simplified for now)
    const summary = this.generateSummary(content);

    // Create document object
    const document: ProjectDocument = {
      id: this.generateId(),
      name: file.name,
      type: this.getDocumentType(file),
      size: file.size,
      uploadedAt: new Date().toISOString(),
      content,
      summary,
      tags: this.generateTags(content)
    };

    // Save to localStorage
    this.saveDocument(projectCode, document);

    return document;
  }

  private static validateFile(file: File): void {
    if (file.size > this.MAX_FILE_SIZE) {
      throw new Error(`File size exceeds ${this.MAX_FILE_SIZE / 1024 / 1024}MB limit`);
    }

    if (!this.ALLOWED_TYPES.includes(file.type)) {
      throw new Error('Unsupported file type. Please upload PDF, TXT, MD, or Word documents.');
    }
  }

  private static async extractTextContent(file: File): Promise<string> {
    const fileType = file.type;

    // Plain text files
    if (fileType === 'text/plain' || fileType === 'text/markdown') {
      return await file.text();
    }

    // PDF files - lazy load PDF.js
    if (fileType === 'application/pdf') {
      return await this.extractPdfText(file);
    }

    // Word documents - lazy load mammoth
    if (fileType === 'application/msword' ||
        fileType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      return await this.extractWordText(file);
    }

    return '';
  }

  private static async extractPdfText(file: File): Promise<string> {
    try {
      const pdfjs = await this.loadPdfJs();
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;

      let fullText = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        const pageText = textContent.items
          .map((item) => 'str' in item ? item.str : '')
          .join(' ');
        fullText += pageText + '\n';
      }

      return fullText;
    } catch (error) {
      if (process.env.NODE_ENV === 'development') {
        logger.error('Error extracting PDF text:', error);
      }
      throw new Error('Failed to extract text from PDF');
    }
  }

  private static async extractWordText(file: File): Promise<string> {
    try {
      const mammothLib = await this.loadMammoth();
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammothLib.extractRawText({ arrayBuffer });
      return result.value;
    } catch (error) {
      if (process.env.NODE_ENV === 'development') {
        logger.error('Error extracting Word text:', error);
      }
      throw new Error('Failed to extract text from Word document');
    }
  }

  private static generateSummary(content: string): string {
    // Simple summary generation - take first 200 characters
    const cleanContent = content.replace(/\s+/g, ' ').trim();
    if (cleanContent.length <= 200) {
      return cleanContent;
    }
    return cleanContent.substring(0, 200) + '...';
  }

  private static generateTags(content: string): string[] {
    const tags: string[] = [];
    const lowerContent = content.toLowerCase();

    // Check for common business terms
    if (lowerContent.includes('revenue') || lowerContent.includes('profit')) {
      tags.push('financials');
    }
    if (lowerContent.includes('customer') || lowerContent.includes('client')) {
      tags.push('customers');
    }
    if (lowerContent.includes('market') || lowerContent.includes('competition')) {
      tags.push('market');
    }
    if (lowerContent.includes('product') || lowerContent.includes('service')) {
      tags.push('offering');
    }
    if (lowerContent.includes('team') || lowerContent.includes('hire')) {
      tags.push('team');
    }

    return tags;
  }

  private static generateId(): string {
    return `doc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private static getDocumentType(file: File): 'pdf' | 'doc' | 'txt' | 'md' {
    if (file.type === 'application/pdf') {return 'pdf';}
    if (file.type.includes('word') || file.type.includes('document')) {return 'doc';}
    if (file.type === 'text/markdown') {return 'md';}
    return 'txt';
  }

  static getDocumentIcon(type: string): string {
    switch(type) {
      case 'pdf': return '📄';
      case 'doc': return '📝';
      case 'txt': return '📃';
      case 'md': return '📋';
      default: return '📎';
    }
  }

  static formatFileSize(bytes: number): string {
    if (bytes === 0) {return '0 Bytes';}
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  }

  private static saveDocument(projectCode: string, document: ProjectDocument): void {
    const storageKey = `buffalo-docs-${projectCode}`;
    // Get raw metadata directly to avoid processing
    const stored = localStorage.getItem(storageKey);
    const existingDocs = stored ? JSON.parse(stored) : [];

    // Store full content in a separate key to prevent data loss
    const contentKey = `buffalo-doc-content-${projectCode}-${document.id}`;
    localStorage.setItem(contentKey, document.content || '');

    // Create metadata with preview for list storage
    const docMetadata = {
      ...document,
      contentPreview: (document.content || '').substring(0, 100), // Add preview field for quick access
      content: '' // Clear full content from metadata to save space
    };
    existingDocs.push(docMetadata);

    // Store metadata only in main storage key
    localStorage.setItem(storageKey, JSON.stringify(existingDocs));
  }

  /**
   * Get all documents metadata for a project.
   * Note: Returns documents with contentPreview (100 chars) only.
   * Use getFullDocument() to retrieve complete content when needed.
   * @param projectCode - The project code
   * @returns Array of documents with contentPreview field instead of full content
   */
  static getDocuments(projectCode: string): ProjectDocument[] {
    const storageKey = `buffalo-docs-${projectCode}`;
    const stored = localStorage.getItem(storageKey);
    if (!stored) {return [];}

    // Return documents with preview in content field for backward compatibility
    const metadata = JSON.parse(stored);
    return metadata.map((doc: any) => ({
      ...doc,
      // Put preview in content field for backward compatibility with existing UI
      content: doc.contentPreview || doc.content || '',
      contentPreview: doc.contentPreview || doc.content?.substring(0, 100) || ''
    }));
  }

  /**
   * Get a full document including complete content.
   * @param projectCode - The project code
   * @param documentId - The document ID
   * @returns The full document with complete content, or null if not found
   */
  static getFullDocument(projectCode: string, documentId: string): ProjectDocument | null {
    // Get document metadata
    const documents = this.getDocuments(projectCode);
    const doc = documents.find(d => d.id === documentId);

    if (!doc) {return null;}

    // Retrieve full content from separate storage
    const contentKey = `buffalo-doc-content-${projectCode}-${documentId}`;
    const fullContent = localStorage.getItem(contentKey);

    // Return document with full content restored
    return {
      ...doc,
      content: fullContent || (doc as any).contentPreview || '' // Fallback to preview if full content missing
    } as ProjectDocument;
  }

  /**
   * Create an iframe embed document
   * @param url - The URL to embed
   * @param title - Title for the embed
   * @param description - Optional description
   * @param projectCode - Project code for storage
   * @returns Promise<ProjectDocument> - The created iframe document
   */
  static async createIframeEmbed(
    url: string,
    title: string,
    description: string | undefined,
    projectCode: string
  ): Promise<ProjectDocument> {
    try {
      // Create embed configuration with validation
      const embedConfig = IframeService.createEmbedConfig(url, title, description);

      if (!embedConfig) {
        throw new Error('Failed to create embed configuration');
      }

      // Estimate "size" for iframe embeds (for UI consistency)
      const estimatedSize = url.length + (title?.length || 0) + (description?.length || 0);

      const document: ProjectDocument = {
        id: `iframe_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        name: title,
        type: 'iframe_embed',
        size: estimatedSize,
        uploadedAt: new Date().toISOString(),
        contentPreview: description ? description.substring(0, 100) : `Embed: ${url}`,
        summary: `${embedConfig.embedType || embedConfig.type || 'custom'} embed: ${title}`,
        tags: ['embed', embedConfig.embedType || embedConfig.type || 'custom', 'interactive'],
        iframeEmbed: embedConfig
      };

      // Save the document
      this.saveDocument(projectCode, document);

      return document;

    } catch (error) {
      throw new Error(`Failed to create iframe embed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  static deleteDocument(projectCode: string, documentId: string): void {
    const documents = this.getDocuments(projectCode);
    const filtered = documents.filter(doc => doc.id !== documentId);

    const storageKey = `buffalo-docs-${projectCode}`;
    localStorage.setItem(storageKey, JSON.stringify(filtered));

    // Also delete the full content from separate storage
    const contentKey = `buffalo-doc-content-${projectCode}-${documentId}`;
    localStorage.removeItem(contentKey);
  }

  static searchDocuments(
    projectCode: string,
    query: string
  ): ProjectDocument[] {
    const documents = this.getDocuments(projectCode);
    const lowerQuery = query.toLowerCase();

    return documents.filter(doc =>
      doc.name.toLowerCase().includes(lowerQuery) ||
      (doc.summary || '').toLowerCase().includes(lowerQuery) ||
      (doc.tags || []).some(tag => tag.toLowerCase().includes(lowerQuery))
    );
  }

  // Simplified version - remove actual implementation if too heavy
  static analyzeDocuments(documents: ProjectDocument[]): {
    totalDocuments: number;
    totalSize: number;
    commonTags: string[];
    documentTypes: Record<string, number>;
  } {
    const totalDocuments = documents.length;
    const totalSize = documents.reduce((sum, doc) => sum + doc.size, 0);

    // Count tags
    const tagCounts: Record<string, number> = {};
    documents.forEach(doc => {
      (doc.tags || []).forEach(tag => {
        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
      });
    });

    // Get most common tags
    const commonTags = Object.entries(tagCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([tag]) => tag);

    // Count document types
    const documentTypes: Record<string, number> = {};
    documents.forEach(doc => {
      documentTypes[doc.type] = (documentTypes[doc.type] || 0) + 1;
    });

    return {
      totalDocuments,
      totalSize,
      commonTags,
      documentTypes
    };
  }
}

export default DocumentService;