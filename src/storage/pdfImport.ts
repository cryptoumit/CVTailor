import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { Experience, Profile } from '../model/schema';

const workerUrl = pdfWorkerUrl;
GlobalWorkerOptions.workerSrc = workerUrl;

export type PdfProfileImport = Partial<Pick<Profile, 'name' | 'title' | 'email' | 'phone' | 'location' | 'website' | 'linkedin' | 'summary' | 'skills' | 'experience'>>;

const dateRange = /((?:(?:0?[1-9]|1[0-2])[/-])?\d{4}|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4})\s*[–—-]\s*(Present|Current|Now|(?:(?:0?[1-9]|1[0-2])[/-])?\d{4}|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4})/i;
const roleHeading = /^(work experience|professional experience|experience|employment history|skills|technical skills|core competencies|language skills|education|certifications|projects|awards|publications)$/i;

export function parseExperience(lines: string[]): Experience[] {
  const roles: Experience[] = [];
  let inExperience = false;
  let current: Experience | undefined;
  for (const rawLine of lines) {
    const line = rawLine.replace(/\s+/g, ' ').trim();
    if (!line) continue;
    if (/^(work experience|professional experience|employment history)$/i.test(line)) {
      inExperience = true;
      continue;
    }
    if (inExperience && roleHeading.test(line)) {
      if (current) roles.push(current);
      current = undefined;
      break;
    }
    if (!inExperience) continue;

    const dateMatch = line.match(dateRange);
    if (dateMatch) {
      if (current) roles.push(current);
      const heading = line.slice(0, dateMatch.index).replace(/[•|,\s]+$/, '').trim();
      const parts = heading.split(/\s+,\s+/).map(part => part.trim()).filter(Boolean);
      const title = parts.shift() || heading;
      const employer = parts.join(', ');
      const end = dateMatch[2].trim();
      current = {
        id: crypto.randomUUID(), employer, title, location: '',
        start: dateMatch[1].trim(), end: /^(present|current|now)$/i.test(end) ? '' : end,
        current: /^(present|current|now)$/i.test(end), description: '', achievements: [],
      };
      continue;
    }
    if (!current) continue;

    const location = line.match(/\b(Remote|(?:[A-Z][\w.-]*\s*)+,\s*[A-Z][\w.-]+(?:\s+[A-Z][\w.-]+)*)\s*$/);
    let content = location ? line.slice(0, location.index).trim() : line;
    if (location && !current.location) current.location = location[1].replace(/\s+/g, ' ').trim();
    content = content.replace(/^•\s*/, '').trim();
    if (!content) continue;
    if (/^•/.test(line)) {
      current.achievements.push({ id: crypto.randomUUID(), text: content, selected: true });
    } else if (current.achievements.length) {
      const last = current.achievements.at(-1)!;
      last.text = `${last.text} ${content}`;
    }
  }
  if (current) roles.push(current);
  return roles;
}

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
    const rows: Array<{ y: number; x: number; parts: string[] }> = [];
    for (const item of content.items) {
      if (!('str' in item) || !item.str.trim()) continue;
      const x = item.transform[4];
      const y = item.transform[5];
      let row = rows.find(candidate => Math.abs(candidate.y - y) <= 3);
      if (!row) rows.push(row = { y, x, parts: [] });
      row.x = Math.min(row.x, x);
      row.parts.push(item.str.trim());
    }
    rows.sort((a, b) => b.y - a.y || a.x - b.x);
    lines.push(...rows.map(row => row.parts.join(' ').replace(/\s+/g, ' ').trim()));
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
  const experience = parseExperience(lines);
  if (experience.length) result.experience = experience;
  return result;
}
