import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { Profile } from '../model/schema';

const workerUrl = pdfWorkerUrl;
GlobalWorkerOptions.workerSrc = workerUrl;

export type PdfProfileImport = Partial<Pick<Profile, 'name' | 'title' | 'email' | 'phone' | 'location' | 'website' | 'linkedin' | 'summary' | 'skills'>>;

/** Extracts selectable PDF text and maps only recognizable content into profile fields. */
export async function parsePdfCv(file: File): Promise<PdfProfileImport> {
  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
    throw new Error('Choose a PDF file.');
  }

  const pdf = await getDocument({ data: await file.arrayBuffer() }).promise;
  const lines: string[] = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    let line = '';
    let lastY: number | undefined;
    for (const item of content.items) {
      if (!('str' in item)) continue;
      const y = item.transform[5];
      if (lastY !== undefined && Math.abs(y - lastY) > 3 && line.trim()) {
        lines.push(line.trim());
        line = '';
      }
      line += `${item.str} `;
      lastY = y;
    }
    if (line.trim()) lines.push(line.trim());
    lines.push('');
  }

  const text = lines.join('\n').replace(/[ \t]+/g, ' ');
  if (!text.trim()) throw new Error('No selectable text was found in this PDF.');
  const result: PdfProfileImport = {};
  const email = text.match(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/)?.[0];
  const phone = text.match(/(?:\+?\d[\d ().-]{7,}\d)/)?.[0]?.trim();
  const linkedin = text.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/[^\s,;]+/i)?.[0];
  const website = text.match(/https?:\/\/[\w.-]+\.[A-Za-z]{2,}(?:\/[^\s]*)?/i)?.[0];
  if (email) result.email = email;
  if (phone) result.phone = phone;
  if (linkedin) result.linkedin = linkedin;
  if (website && !/linkedin\.com/i.test(website)) result.website = website;

  const headings = new Set(['experience', 'work experience', 'professional experience', 'employment history', 'education', 'skills', 'technical skills', 'core competencies', 'summary', 'professional summary', 'profile', 'about']);
  const firstLine = lines.find(line => line.trim() && !headings.has(line.trim().toLowerCase()));
  if (firstLine && firstLine.length < 90 && !/@|https?:|\d{5,}/.test(firstLine)) result.name = firstLine;
  const skillsIndex = lines.findIndex(line => /^(skills|technical skills|core competencies)$/i.test(line.trim()));
  if (skillsIndex >= 0) {
    const skillLine = lines.slice(skillsIndex + 1).find(line => line.trim() && !headings.has(line.trim().toLowerCase()));
    if (skillLine) result.skills = skillLine.split(/[,;•|]/).map(name => name.trim()).filter(Boolean).map(name => ({ id: crypto.randomUUID(), name, category: '' }));
  }
  const summaryIndex = lines.findIndex(line => /^(summary|professional summary|profile|about)$/i.test(line.trim()));
  if (summaryIndex >= 0) {
    const summaryLines: string[] = [];
    for (const line of lines.slice(summaryIndex + 1)) {
      if (!line.trim()) { if (summaryLines.length) break; continue; }
      if (headings.has(line.trim().toLowerCase())) break;
      summaryLines.push(line.trim());
    }
    if (summaryLines.length) result.summary = summaryLines.join(' ');
  }
  return result;
}
