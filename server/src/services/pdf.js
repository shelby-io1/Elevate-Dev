import PDFDocument from 'pdfkit';
import { PassThrough } from 'node:stream';

const GREEN = '#10b981';
const DARK = '#0f172a';
const SLATE = '#334155';

function buildDoc() {
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 40 });
  return doc;
}

function finish(doc) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    const stream = new PassThrough();
    stream.on('data', (c) => chunks.push(c));
    stream.on('end', () => resolve(Buffer.concat(chunks)));
    stream.on('error', reject);
    doc.pipe(stream);
    doc.end();
  });
}

async function generateCertificatePDF({ fullName, course, studentId, issueDate, certificateId }) {
  const doc = buildDoc();
  const W = doc.page.width;
  const H = doc.page.height;

  // Background border
  doc.rect(18, 18, W - 36, H - 36).lineWidth(2).stroke(GREEN);
  doc.rect(24, 24, W - 48, H - 48).lineWidth(0.5).stroke(GREEN);

  doc.font('Helvetica-Bold').fontSize(16).fillColor(GREEN).text('ELEVATEDEV', W / 2, 60, { align: 'center' });
  doc.font('Helvetica').fontSize(10).fillColor(SLATE).text('up leveling your tech career', W / 2, 80, { align: 'center' });

  doc.moveTo(60, 105).lineTo(W - 60, 105).strokeColor(GREEN).stroke();

  doc.font('Helvetica-Bold').fontSize(28).fillColor(DARK).text('Certificate of Completion', W / 2, 130, { align: 'center' });
  doc.font('Helvetica').fontSize(13).fillColor(SLATE).text('This certificate is proudly presented to', W / 2, 175, { align: 'center' });

  doc.font('Helvetica-Bold').fontSize(34).fillColor(GREEN).text(fullName, W / 2, 205, { align: 'center' });

  doc.font('Helvetica').fontSize(13).fillColor(SLATE).text(
    `for successfully completing the ${course} internship program`,
    W / 2, 265, { align: 'center', width: 520 }
  );
  doc.font('Helvetica').fontSize(12).fillColor(SLATE).text(
    `with demonstrated commitment, practical delivery, and verified outcomes.`,
    W / 2, 285, { align: 'center', width: 520 }
  );

  // Footer meta
  doc.font('Helvetica').fontSize(10).fillColor(SLATE).text(`Certificate ID: ${certificateId}`, W / 2, 380, { align: 'center' });
  doc.font('Helvetica').fontSize(10).fillColor(SLATE).text(`Student ID: ${studentId}`, W / 2, 398, { align: 'center' });
  doc.font('Helvetica').fontSize(10).fillColor(SLATE).text(`Issue Date: ${issueDate}`, W / 2, 416, { align: 'center' });

  doc.moveTo(W / 2 - 120, H - 90).lineTo(W / 2 + 120, H - 90).strokeColor(DARK).stroke();
  doc.font('Helvetica-Bold').fontSize(11).fillColor(DARK).text('ElevateDev', W / 2, H - 88, { align: 'center' });
  doc.font('Helvetica').fontSize(9).fillColor(SLATE).text('Authorized Signature', W / 2, H - 72, { align: 'center' });

  doc.font('Helvetica-Oblique').fontSize(8).fillColor(SLATE).text(
    'Verify this certificate at https://elevatedev.pk/verification.html using the Certificate ID.',
    W / 2, H - 40, { align: 'center' }
  );

  return finish(doc);
}

async function generateOfferLetterPDF({ fullName, course, startDate, endDate, cohort }) {
  const doc = new PDFDocument({ size: 'A4', margin: 56 });
  const W = doc.page.width;

  doc.rect(0, 0, W, 8).fill(GREEN);
  doc.font('Helvetica-Bold').fontSize(16).fillColor(DARK).text('ElevateDev', { continued: true });
  doc.font('Helvetica').fontSize(10).fillColor(SLATE).text('   — up leveling your tech career', { align: 'right' });

  doc.moveDown(2);
  doc.font('Helvetica-Bold').fontSize(20).fillColor(DARK).text('Offer of Internship');
  doc.moveDown(1);

  doc.font('Helvetica').fontSize(12).fillColor(DARK).text(`Date: ${new Date().toLocaleDateString('en-GB')}`);
  doc.moveDown(1);
  doc.font('Helvetica').fontSize(12).fillColor(DARK).text(`Dear ${fullName},`);

  doc.moveDown(1);
  doc.font('Helvetica').fontSize(12).fillColor(SLATE).text(
    `We are delighted to offer you a position as an intern in the ${course} program at ElevateDev, starting ${startDate} and running through ${endDate} (${cohort}).`
  );
  doc.moveDown(0.6);
  doc.font('Helvetica').fontSize(12).fillColor(SLATE).text(
    'During your internship you will work on real projects with mentor guidance, weekly checkpoints, and a portfolio-ready outcome. Your progress will be tracked through our intern portal, and on successful completion you will receive a verified certificate, a letter of recommendation, and a structured evaluation.'
  );
  doc.moveDown(0.6);
  doc.font('Helvetica').fontSize(12).fillColor(SLATE).text(
    'We look forward to a productive journey together.'
  );

  doc.moveDown(3);
  doc.font('Helvetica-Bold').fontSize(12).fillColor(DARK).text('For ElevateDev');
  doc.moveDown(0.5);
  doc.font('Helvetica-Oblique').fontSize(10).fillColor(SLATE).text('Program Management');

  doc.rect(0, doc.page.height - 8, W, 8).fill(GREEN);
  return finish(doc);
}

async function generateLORPDF({ fullName, course, startDate, endDate }) {
  const doc = new PDFDocument({ size: 'A4', margin: 56 });
  const W = doc.page.width;

  doc.rect(0, 0, W, 8).fill(GREEN);
  doc.font('Helvetica-Bold').fontSize(16).fillColor(DARK).text('ElevateDev');
  doc.moveDown(2);
  doc.font('Helvetica-Bold').fontSize(20).fillColor(DARK).text('Letter of Recommendation');
  doc.moveDown(1.5);

  doc.font('Helvetica').fontSize(12).fillColor(SLATE).text(
    `To whom it may concern,`
  );
  doc.moveDown(1);
  doc.font('Helvetica').fontSize(12).fillColor(SLATE).text(
    `I am pleased to recommend ${fullName}, who completed the ${course} internship at ElevateDev from ${startDate} to ${endDate}.`
  );
  doc.moveDown(0.6);
  doc.font('Helvetica').fontSize(12).fillColor(SLATE).text(
    'Throughout the program, the candidate demonstrated strong technical aptitude, consistent commitment to weekly milestones, and the ability to deliver real project work with mentor guidance. They showed initiative in problem-solving and communicated progress clearly.'
  );
  doc.moveDown(0.6);
  doc.font('Helvetica').fontSize(12).fillColor(SLATE).text(
    'I am confident that their practical skills, work ethic, and collaborative mindset will serve them well in any future academic or professional endeavor.'
  );
  doc.moveDown(2);
  doc.font('Helvetica-Bold').fontSize(12).fillColor(DARK).text('Warm regards,');
  doc.moveDown(0.4);
  doc.font('Helvetica-Bold').fontSize(12).fillColor(DARK).text('Program Management');
  doc.font('Helvetica').fontSize(10).fillColor(SLATE).text('ElevateDev — up leveling your tech career');

  doc.rect(0, doc.page.height - 8, W, 8).fill(GREEN);
  return finish(doc);
}

async function generateInvoicePDF({ fullName, course, amountPkr, invoiceNo }) {
  const doc = new PDFDocument({ size: 'A4', margin: 56 });
  const W = doc.page.width;

  doc.rect(0, 0, W, 8).fill(GREEN);
  doc.font('Helvetica-Bold').fontSize(16).fillColor(DARK).text('ElevateDev');
  doc.moveDown(2);
  doc.font('Helvetica-Bold').fontSize(18).fillColor(DARK).text(`Invoice ${invoiceNo}`);
  doc.moveDown(0.4);
  doc.font('Helvetica').fontSize(11).fillColor(SLATE).text(`Billed to: ${fullName}`);
  doc.font('Helvetica').fontSize(11).fillColor(SLATE).text(`Course: ${course}`);
  doc.moveDown(1.5);

  doc.font('Helvetica-Bold').fontSize(12).fillColor(DARK).text('Charges');
  doc.moveTo(56, doc.y).lineTo(W - 56, doc.y).strokeColor(SLATE).stroke();
  doc.moveDown(0.4);
  doc.font('Helvetica').fontSize(12).fillColor(DARK).text('Training Program Fee', 56, doc.y);
  doc.font('Helvetica-Bold').fontSize(12).fillColor(DARK).text(`PKR ${amountPkr.toLocaleString()}`, W - 60, doc.y, { align: 'right' });
  doc.moveDown(1.5);
  doc.moveTo(56, doc.y).lineTo(W - 56, doc.y).strokeColor(SLATE).stroke();
  doc.moveDown(0.4);
  doc.font('Helvetica').fontSize(11).fillColor(SLATE).text(
    'Please complete the payment via the payment instructions provided by the program team. This invoice is auto-generated by the ElevateDev billing system.'
  );
  doc.moveDown(2);
  doc.font('Helvetica').fontSize(10).fillColor(SLATE).text(`Generated on ${new Date().toLocaleDateString('en-GB')}`);

  doc.rect(0, doc.page.height - 8, W, 8).fill(GREEN);
  return finish(doc);
}

export { generateCertificatePDF, generateOfferLetterPDF, generateLORPDF, generateInvoicePDF };
