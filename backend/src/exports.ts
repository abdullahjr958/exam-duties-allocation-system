import PDFDocument from 'pdfkit';
import type { Response } from 'express';
import type { Duty } from './services/rosters.js';

const localTime=(date:Date)=>new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Karachi',dateStyle:'medium',timeStyle:'short'}).format(date);
export function csvCell(value:unknown):string {
  const raw=String(value??'');
  // A leading apostrophe prevents spreadsheet formulas, including leading whitespace.
  const safe=/^[\s]*[=+@-]/.test(raw)||/^[\t\r\n]/.test(raw)?`'${raw}`:raw;
  return `"${safe.replace(/"/g,'""')}"`;
}
export function toCsv(duties:Duty[]):string {
  const header=['Staff code','Staff name','Course code','Course name','Room','Start (Asia/Karachi)','End (Asia/Karachi)','Slot','Vacancy reasons'];
  return '\uFEFF'+[header,...duties.map(d=>[d.staffCode,d.staffName??'VACANT',d.courseCode,d.courseName,d.roomName,localTime(d.startsAt),localTime(d.endsAt),d.slot,d.vacancyReasons.join('; ')])].map(row=>row.map(csvCell).join(',')).join('\r\n');
}
export function streamPdf(res:Response,duties:Duty[],version:number) {
  const doc=new PDFDocument({size:'A4',margin:42,bufferPages:true});
  res.type('pdf').attachment(`exam-duties-v${version}.pdf`);
  doc.on('error',()=>{if(!res.headersSent)res.status(500).end();else res.end();});
  doc.pipe(res);
  doc.fontSize(20).text('Examination Duty Roster');
  doc.moveDown(.5).fontSize(10).fillColor('#475569').text(`Published version ${version} | All times Asia/Karachi`);
  doc.moveDown();
  if(!duties.length)doc.text('No duties match this view.');
  for(const d of duties){
    if(doc.y>680)doc.addPage();
    doc.fillColor('#0f172a').fontSize(12).text(`${d.courseCode} - ${d.courseName}`);
    doc.fontSize(10).text(`${d.roomName} | Slot ${d.slot} | ${d.staffName??'VACANT'}${d.staffCode?` (${d.staffCode})`:''}`);
    doc.fillColor('#475569').text(`${localTime(d.startsAt)} to ${localTime(d.endsAt)}`);
    if(d.vacancyReasons.length)doc.fillColor('#b45309').text(`Vacancy: ${d.vacancyReasons.join(', ')}`);
    doc.moveDown();
  }
  doc.end();
}
