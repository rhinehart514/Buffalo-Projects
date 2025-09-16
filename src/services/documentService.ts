import { ProjectDocument } from '../types';
import * as pdfjsLib from 'pdfjs-dist';
import * as mammoth from 'mammoth';

// Configure PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

class DocumentService {
  private static readonly MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
  private static readonly ALLOWED_TYPES = [
    'application/pdf', 
    'text/plain', 
    'text/markdown',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ];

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

    if (!this.ALLOWED_TYPES.includes(file.type) && !this.isTextFile(file) && !this.isDocFile(file)) {
      throw new Error('Only PDF, TXT, MD, DOC, and DOCX files are supported');
    }
  }

  private static isTextFile(file: File): boolean {
    return file.name.endsWith('.txt') || 
           file.name.endsWith('.md') || 
           file.name.endsWith('.markdown');
  }

  private static isDocFile(file: File): boolean {
    return file.name.endsWith('.doc') || 
           file.name.endsWith('.docx') ||
           file.type === 'application/msword' ||
           file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }

  private static getDocumentType(file: File): 'pdf' | 'txt' | 'md' | 'doc' {
    if (file.type === 'application/pdf') return 'pdf';
    if (file.name.endsWith('.md') || file.name.endsWith('.markdown')) return 'md';
    if (this.isDocFile(file)) return 'doc';
    return 'txt';
  }

  private static async extractTextContent(file: File): Promise<string> {
    if (file.type === 'application/pdf') {
      return await this.extractPDFText(file);
    } else if (this.isDocFile(file)) {
      return await this.extractDocText(file);
    } else {
      return await this.extractPlainText(file);
    }
  }

  private static async extractPDFText(file: File): Promise<string> {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      
      let fullText = '';
      
      // Extract text from each page
      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const textContent = await page.getTextContent();
        
        const pageText = textContent.items
          .filter((item): item is any => 'str' in item)
          .map(item => item.str)
          .join(' ');
        
        fullText += `\n--- Page ${pageNum} ---\n${pageText}\n`;
      }
      
      return fullText.trim() || `[PDF processed but no readable text found in ${file.name}]`;
    } catch (error) {
      console.error('PDF extraction error:', error);
      return `[Error extracting PDF text from ${file.name}. The file may be corrupted, password-protected, or contain only images.]`;
    }
  }

  private static async extractDocText(file: File): Promise<string> {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer });
      
      if (result.value && result.value.trim()) {
        let content = result.value.trim();
        
        // Add warnings if there were issues
        if (result.messages && result.messages.length > 0) {
          const warnings = result.messages
            .filter(msg => msg.type === 'warning')
            .map(msg => msg.message);
          
          if (warnings.length > 0) {
            content += `\n\n--- Extraction Warnings ---\n${warnings.join('\n')}`;
          }
        }
        
        return content;
      } else {
        return `[Document processed but no readable text found in ${file.name}]`;
      }
    } catch (error) {
      console.error('DOC extraction error:', error);
      return `[Error extracting text from ${file.name}. The file may be corrupted or in an unsupported format.]`;
    }
  }

  private static async extractPlainText(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target?.result as string;
        resolve(text || '');
      };
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsText(file);
    });
  }

  private static generateSummary(content: string): string {
    // Simple extractive summary - take first 300 chars and key sentences
    const sentences = content.split(/[.!?]+/).filter(s => s.trim().length > 20);
    const firstSentence = sentences[0]?.trim() || '';
    
    if (content.length <= 300) {
      return content.trim();
    }

    // Look for key business terms
    const keyTermSentences = sentences.filter(s => 
      /\b(market|customer|revenue|problem|solution|competitive|strategy|goal|objective)\b/i.test(s)
    ).slice(0, 2);

    let summary = firstSentence;
    if (keyTermSentences.length > 0 && !keyTermSentences.includes(firstSentence)) {
      summary += '. ' + keyTermSentences[0];
    }

    return summary.slice(0, 300) + (summary.length > 300 ? '...' : '');
  }

  private static generateTags(content: string): string[] {
    const text = content.toLowerCase();
    const tags: string[] = [];

    // Business model and strategy tags
    if (/\b(business model|canvas|lean canvas|value proposition)\b/.test(text)) tags.push('business-model');
    if (/\b(market research|market analysis|market size|tam|som)\b/.test(text)) tags.push('market-analysis');
    if (/\b(competitive analysis|competitor|competition|swot)\b/.test(text)) tags.push('competitive');
    if (/\b(customer|user|segment|persona|target audience)\b/.test(text)) tags.push('customer-focused');
    
    // Financial and business planning
    if (/\b(revenue|pricing|monetization|financial|budget|forecast)\b/.test(text)) tags.push('financial');
    if (/\b(business plan|strategy|roadmap|objectives|goals)\b/.test(text)) tags.push('planning');
    if (/\b(funding|investment|venture capital|angel|grant)\b/.test(text)) tags.push('funding');
    
    // Product and development
    if (/\b(product|feature|mvp|prototype|development)\b/.test(text)) tags.push('product');
    if (/\b(technology|tech stack|software|platform)\b/.test(text)) tags.push('technical');
    if (/\b(design|user experience|ux|ui|interface)\b/.test(text)) tags.push('design');
    
    // Marketing and sales
    if (/\b(marketing|promotion|advertising|branding)\b/.test(text)) tags.push('marketing');
    if (/\b(sales|selling|conversion|funnel|lead)\b/.test(text)) tags.push('sales');
    if (/\b(channel|distribution|partnership|affiliate)\b/.test(text)) tags.push('distribution');
    
    // Operations and management
    if (/\b(team|hiring|human resources|talent)\b/.test(text)) tags.push('team');
    if (/\b(operations|process|workflow|logistics)\b/.test(text)) tags.push('operations');
    if (/\b(legal|compliance|intellectual property|patent)\b/.test(text)) tags.push('legal');
    
    // Industry and domain specific
    if (/\b(saas|software as a service|subscription)\b/.test(text)) tags.push('saas');
    if (/\b(e-commerce|ecommerce|online store|retail)\b/.test(text)) tags.push('ecommerce');
    if (/\b(mobile app|ios|android|app store)\b/.test(text)) tags.push('mobile');
    if (/\b(artificial intelligence|ai|machine learning|ml)\b/.test(text)) tags.push('ai-tech');
    if (/\b(healthcare|medical|health tech|telemedicine)\b/.test(text)) tags.push('healthcare');
    if (/\b(education|edtech|learning|training)\b/.test(text)) tags.push('education');
    if (/\b(fintech|financial technology|payments|banking)\b/.test(text)) tags.push('fintech');
    
    // Risk and validation
    if (/\b(risk|challenge|threat|barrier|obstacle)\b/.test(text)) tags.push('risk-analysis');
    if (/\b(validation|testing|experiment|hypothesis)\b/.test(text)) tags.push('validation');
    if (/\b(pivot|iteration|feedback|learning)\b/.test(text)) tags.push('iteration');

    // Academic and research
    if (/\b(research|study|analysis|report|data)\b/.test(text)) tags.push('research');
    if (/\b(case study|example|best practice|benchmark)\b/.test(text)) tags.push('case-study');
    if (/\b(thesis|dissertation|academic|university)\b/.test(text)) tags.push('academic');

    return tags.length > 0 ? tags : ['general'];
  }

  private static generateId(): string {
    return 'doc_' + Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
  }

  private static saveDocument(projectCode: string, document: ProjectDocument): void {
    const key = `buffalo_project_${projectCode}`;
    const workspaceData = localStorage.getItem(key);
    
    if (workspaceData) {
      const workspace = JSON.parse(workspaceData);
      if (!workspace.documents) {
        workspace.documents = [];
      }
      workspace.documents.push(document);
      localStorage.setItem(key, JSON.stringify(workspace));
    }
  }

  static getDocuments(projectCode: string): ProjectDocument[] {
    const key = `buffalo_project_${projectCode}`;
    const workspaceData = localStorage.getItem(key);
    
    if (workspaceData) {
      const workspace = JSON.parse(workspaceData);
      return workspace.documents || [];
    }
    
    return [];
  }

  static deleteDocument(projectCode: string, documentId: string): void {
    const key = `buffalo_project_${projectCode}`;
    const workspaceData = localStorage.getItem(key);
    
    if (workspaceData) {
      const workspace = JSON.parse(workspaceData);
      if (workspace.documents) {
        workspace.documents = workspace.documents.filter((doc: ProjectDocument) => doc.id !== documentId);
        localStorage.setItem(key, JSON.stringify(workspace));
      }
    }
  }

  static formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  static getDocumentIcon(type: 'pdf' | 'txt' | 'md' | 'doc'): string {
    switch (type) {
      case 'pdf': return '📄';
      case 'md': return '📝';
      case 'txt': return '📋';
      case 'doc': return '📃';
      default: return '📄';
    }
  }
}

export default DocumentService;