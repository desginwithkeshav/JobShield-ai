import type { ScanRecord } from '../types/scan';

export interface MessagePreset {
  id: string;
  label: string;
  riskTag: string;
  companyName: string;
  recruiterEmail: string;
  text: string;
}

export const MESSAGE_PRESETS: MessagePreset[] = [
  {
    id: 'msg-fee-scam',
    label: 'Fee Demand Scam',
    riskTag: 'Fee & urgency',
    companyName: 'Infosys Global Talent',
    recruiterEmail: 'infosys.onboarding.hr@gmail.com',
    text: `Congratulations! Your profile has been shortlisted for the Remote Software Engineering Intern position at Infosys Global Talent with no interview required.

Stipend: ₹45,000/month + Work From Home laptop kit.

Because seats are limited, you must pay a refundable registration and laptop verification fee of ₹2,499 via UPI transfer within 2 hours today only, or your slot will be cancelled automatically.

Reply immediately to confirm and message our hiring coordinator ONLY on Telegram: @infosys_hr_desk_bot for onboarding steps. Please also send your Aadhaar copy once payment is done.`,
  },
  {
    id: 'msg-telegram-task',
    label: 'Telegram Task Offer',
    riskTag: 'Messaging app',
    companyName: 'Apex Digital Media',
    recruiterEmail: 'hr.apexremote@outlook.com',
    text: `Hi there! We saw your resume online. We are hiring students for a simple typing job / social media like and subscribe task. No experience needed — work 1 to 2 hours daily from your phone and earn ₹18,000 per week with daily payout!

Direct selection — just join our Telegram group at https://t.me/apex_daily_tasks_demo and message our mentor on WhatsApp only to claim your welcome bonus.`,
  },
  {
    id: 'msg-legit-intern',
    label: 'Standard Engineering Invite',
    riskTag: 'Standard process',
    companyName: 'Stripe',
    recruiterEmail: 'campus-recruiting@stripe.com',
    text: `Hello,

Thank you for submitting your application for the Software Engineering Intern (Summer) role via our official careers portal. Our engineering team would like to invite you to a 45-minute technical interview covering data structures and practical problem solving.

Please select your preferred interview window using your candidate dashboard link. There are never any fees associated with our application or onboarding process. Let us know if you need any accommodations.

Best regards,
University Recruiting Team, Stripe`,
  },
];

export interface UrlPreset {
  id: string;
  label: string;
  url: string;
  companyName: string;
  recruiterEmail: string;
}

export const URL_PRESETS: UrlPreset[] = [
  {
    id: 'url-lookalike',
    label: 'Suspicious Lookalike Portal',
    url: 'https://tcs-global-internship-offer.wixsite.com/portal-verify',
    companyName: 'TCS',
    recruiterEmail: 'tcs.campus.selection@gmail.com',
  },
  {
    id: 'url-stripe-legit',
    label: 'Established Careers Portal',
    url: 'https://stripe.com/jobs/university',
    companyName: 'Stripe',
    recruiterEmail: 'university@stripe.com',
  },
  {
    id: 'url-unverified-tld',
    label: 'Unusual TLD Hiring Link',
    url: 'https://remote-fast-internships.xyz/apply-now',
    companyName: 'CloudVerve Technologies',
    recruiterEmail: 'hiring@gmail.com',
  },
];

/**
 * Generates a realistic fictional offer letter PNG image on an HTML canvas so
 * users can test Tab B multimodal document scanning with a single click.
 */
export async function generateSampleOfferLetterImage(
  variant: 'suspicious' | 'clean'
): Promise<{ fileName: string; mimeType: string; base64Data: string; dataUrl: string; sizeBytes: number }> {
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 1160;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas for sample offer letter.');
  }

  // White paper background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (variant === 'suspicious') {
    // Amateurish header bar with loud color
    ctx.fillStyle = '#1E3A8A';
    ctx.fillRect(0, 0, 900, 118);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('AMAZ0N GLOBAL TECH INTERNSHIP HUB', 48, 56);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = '#BFDBFE';
    ctx.fillText('Email: amazon.hr.direct.desk@gmail.com  |  Telegram Only: @amzn_offer_verify', 48, 90);

    ctx.fillStyle = '#DC2626';
    ctx.fillRect(48, 152, 804, 42);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText('SAMPLE FICTIONAL DOCUMENT FOR DEMO — URGENT OFFER CONFIRMATION', 66, 179);

    ctx.fillStyle = '#111827';
    ctx.font = '16px sans-serif';
    const lines = [
      'Date: December 29, 2026',
      'Ref No: AMZ/FAST-TRACK/2026/0091',
      '',
      'Dear Candidate,',
      '',
      'Congratulation!! You have been DIRECTLY SELECTED for Remote Data Analyst Intern',
      'without any interview round based on your academic profile.',
      '',
      'Compensation & Benefits:',
      '  • Stipend: ₹65,000 / month + Guaranteed Full-Time Conversion',
      '  • Working Hours: Flexible 2 hours/day (Work From Home)',
      '  • Company Laptop Dispatch immediately after verification',
      '',
      'Mandatory Onboarding Security Deposit:',
      '  To reserve your internship slot and receive your laptop courier tracking ID,',
      '  you MUST transfer a refundable registration & training fee of ₹3,499 via UPI',
      '  within 3 HOURS of receiving this letter.',
      '',
      '  UPI ID: hr-desk-verify-temp@okaxis (Pay immediately — offer expires tonight)',
      '',
      'Important Instructions:',
      '  1. Do NOT discuss this offer with campus placement cells or third parties.',
      '  2. Send payment screenshot and your OTP verification code to @amzn_offer_verify',
      '     on Telegram.',
      '  3. Failure to pay within deadline cancels your selection permanently.',
      '',
      'Sincerely,',
      'Senior HR Recruitment Cell (Direct Selection Desk)',
      'Contact: +91-90000-00000 (WhatsApp messages only)',
    ];

    let y = 246;
    for (const line of lines) {
      if (line.startsWith('Mandatory') || line.startsWith('Compensation') || line.startsWith('Important')) {
        ctx.font = 'bold 18px sans-serif';
        ctx.fillStyle = '#1E3A8A';
      } else if (line.includes('₹3,499') || line.includes('UPI ID') || line.includes('3 HOURS')) {
        ctx.font = 'bold 16px sans-serif';
        ctx.fillStyle = '#B91C1C';
      } else {
        ctx.font = '16px sans-serif';
        ctx.fillStyle = '#1F2937';
      }
      ctx.fillText(line, 56, y);
      y += 31;
    }

    // Crude stamp circle
    ctx.strokeStyle = '#7C3AED';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(715, 1020, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = 'bold 13px sans-serif';
    ctx.fillStyle = '#7C3AED';
    ctx.fillText('DIRECT HR', 678, 1016);
    ctx.fillText('APPROVED', 679, 1036);
  } else {
    // Clean corporate sample offer
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, 900, 10);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('Northwind Systems Inc.', 56, 76);
    ctx.font = '14px sans-serif';
    ctx.fillStyle = '#475569';
    ctx.fillText('400 Market Street, Suite 1200, San Francisco, CA 94105  ·  northwindsystems.example', 56, 104);

    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(56, 130, 788, 1);

    ctx.fillStyle = '#64748B';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('SAMPLE FICTIONAL OFFER LETTER FOR DEMO', 56, 160);

    const lines = [
      'December 29, 2026',
      '',
      'Subject: Offer of Internship — Software Engineering Intern (Summer 2027)',
      '',
      'Dear Candidate,',
      '',
      'Following your technical interviews with our Platform Engineering team on December 14',
      'and December 18, Northwind Systems Inc. is pleased to extend an offer for the position',
      'of Software Engineering Intern, reporting to Maya Patel, Engineering Manager.',
      '',
      'Key Terms:',
      '  • Start Date: June 7, 2027 (12-week program)',
      '  • Compensation: $48.00/hour, paid bi-weekly via standard payroll',
      '  • Location: Hybrid — San Francisco office (Tue–Thu)',
      '  • Equipment: Laptop provided at no cost prior to orientation',
      '',
      'Next Steps:',
      '  1. Review the complete confidentiality and employment agreement in the official',
      '     candidate portal before January 12, 2027.',
      '  2. Northwind Systems never requests fees, deposits, or sensitive account PINs.',
      '  3. Reach out to university-recruiting@northwindsystems.example with any questions.',
      '',
      'We look forward to welcoming you to the team.',
      '',
      'Warm regards,',
      'Elena Gomez',
      'Director, Early Career Recruiting',
      'Northwind Systems Inc.',
    ];

    let y = 216;
    for (const line of lines) {
      if (line.startsWith('Subject:') || line.startsWith('Key Terms:') || line.startsWith('Next Steps:')) {
        ctx.font = 'bold 17px sans-serif';
        ctx.fillStyle = '#0F172A';
      } else {
        ctx.font = '16px sans-serif';
        ctx.fillStyle = '#334155';
      }
      ctx.fillText(line, 56, y);
      y += 32;
    }
  }

  const dataUrl = canvas.toDataURL('image/png');
  const base64Data = dataUrl.split(',')[1] ?? '';
  const sizeBytes = Math.floor((base64Data.length * 3) / 4);
  return {
    fileName:
      variant === 'suspicious'
        ? 'sample_suspicious_offer_letter.png'
        : 'sample_standard_offer_letter.png',
    mimeType: 'image/png',
    base64Data,
    dataUrl,
    sizeBytes,
  };
}

/**
 * Deterministic sample history records so first-time users immediately see
 * realistic populated reports on the Dashboard and Scan History pages.
 */
export const SEEDED_SAMPLE_SCANS: ScanRecord[] = [
  {
    id: 'sample-scan-001',
    createdAt: '2026-12-28T16:40:00.000Z',
    type: 'message',
    title: 'Global Tech Remote Intern — Registration Fee Notice',
    subjectLabel: 'infosys.onboarding.hr@gmail.com',
    riskScore: 91,
    riskLevel: 'Critical',
    confidence: 'High',
    summary:
      'This message exhibits multiple high-risk recruitment scam indicators, including a refundable registration fee demand, urgent 2-hour payment pressure, Telegram-only onboarding, and a personal Gmail sender claiming to represent an enterprise firm.',
    evidenceBasedExplanation:
      'Combining deterministic rule checks with contextual risk analysis reveals four converging high-severity signals. Established enterprises do not request UPI verification fees prior to onboarding, nor do they route official candidate verification through anonymous Telegram bots. While this automated review cannot independently attribute the sender, the submitted message shows strong indicators associated with advance-fee internship fraud.',
    warningSigns: [
      {
        title: 'Upfront fee or payment demand detected',
        severity: 'critical',
        source: 'both',
        evidence: 'pay a refundable registration and laptop verification fee of ₹2,499 via UPI',
        detail: 'Legitimate employers do not charge candidates refundable registration, training, or laptop dispatch fees.',
      },
      {
        title: 'Personal email domain associated with well-known brand',
        severity: 'critical',
        source: 'both',
        evidence: 'infosys.onboarding.hr@gmail.com referencing "infosys"',
        detail: 'Major IT services firms issue recruitment communications from official corporate domains.',
      },
      {
        title: 'Messaging-app-only communication or interview',
        severity: 'high',
        source: 'rule',
        evidence: 'message our hiring coordinator ONLY on Telegram: @infosys_hr_desk_bot',
        detail: 'Directing hiring workflows solely to Telegram bypasses verifiable corporate email threads.',
      },
      {
        title: 'Urgent deadline or pressure language',
        severity: 'high',
        source: 'rule',
        evidence: 'within 2 hours today only, or your slot will be cancelled',
        detail: 'Compressed payment windows discourage candidates from consulting career offices or official portals.',
      },
    ],
    positiveSignals: [],
    recommendedSteps: [
      'Do not transfer money, UPI deposits, or share identity documents such as Aadhaar/PAN.',
      'Check the official Infosys careers portal directly by typing its domain into your browser.',
      'If you already paid or shared sensitive IDs, contact your bank and local cybercrime reporting portal immediately.',
    ],
    limitations: [
      'Analysis is based solely on the pasted message text without verifying raw email SMTP headers.',
      'Risk classifications highlight warning indicators and do not constitute a legal determination of fraud.',
    ],
    breakdown: {
      clientRuleScore: 100,
      aiScore: 86,
      clientRuleWeight: 0.35,
      aiWeight: 0.65,
      finalScore: 91,
      ruleFindings: [
        {
          id: 'fee-demand',
          category: 'Financial Red Flag',
          title: 'Upfront fee or payment demand detected',
          severity: 'critical',
          weight: 34,
          evidence: 'registration and laptop verification fee of ₹2,499 via UPI',
          explanation: 'Legitimate employers typically do not require candidates to pay registration or equipment fees.',
        },
        {
          id: 'personal-email-mnc',
          category: 'Sender Identity',
          title: 'Personal email domain associated with well-known brand',
          severity: 'critical',
          weight: 30,
          evidence: 'infosys.onboarding.hr@gmail.com referencing "infosys"',
          explanation: 'Large organizations send offers from verified corporate domains.',
        },
        {
          id: 'messaging-app-only',
          category: 'Contact Channel',
          title: 'Messaging-app-only communication or interview',
          severity: 'high',
          weight: 20,
          evidence: 'ONLY on Telegram: @infosys_hr_desk_bot',
          explanation: 'Off-platform messaging avoids corporate audit trails.',
        },
        {
          id: 'urgent-pressure',
          category: 'Coercive Timing',
          title: 'Urgent deadline or pressure language',
          severity: 'high',
          weight: 18,
          evidence: 'within 2 hours today only',
          explanation: 'Urgency pressures candidates to skip verification.',
        },
      ],
    },
    inputSnapshot: {
      label: 'Recruitment Message (Sample)',
      contentPreview: 'Congratulations! Your profile has been shortlisted for Remote Software Engineering Intern… pay ₹2,499 via UPI within 2 hours.',
      companyName: 'Infosys Global Talent',
      recruiterEmail: 'infosys.onboarding.hr@gmail.com',
    },
    extractedHighlights: {
      roleTitle: 'Remote Software Engineering Intern',
      companyName: 'Infosys Global Talent (claimed)',
      compensationMentioned: '₹45,000/month',
      contactChannel: 'Gmail + Telegram bot',
      feeMentioned: '₹2,499 refundable fee',
    },
    isSample: true,
  },
  {
    id: 'sample-scan-002',
    createdAt: '2026-12-27T11:15:00.000Z',
    type: 'url',
    title: 'TCS Lookalike Portal Verification',
    subjectLabel: 'tcs-global-internship-offer.wixsite.com',
    riskScore: 68,
    riskLevel: 'High',
    confidence: 'Medium',
    summary:
      'The submitted URL exhibits high-risk impersonation indicators. It uses a free Wix subdomain containing brand keywords rather than an established corporate domain, paired with a personal Gmail contact address.',
    evidenceBasedExplanation:
      'Public web verification confirms that Tata Consultancy Services operates recruiting portals on its official domain family (tcs.com / ibegin.tcs.com). No verified link exists between this free site-builder subdomain and official university hiring programs.',
    warningSigns: [
      {
        title: 'Hosted on free site builder or URL shortener',
        severity: 'medium',
        source: 'both',
        evidence: 'tcs-global-internship-offer.wixsite.com',
        detail: 'Official enterprise recruiting portals do not host offer verification pages on free Wix subdomains.',
      },
      {
        title: 'Potential lookalike or hyphenated domain pattern',
        severity: 'high',
        source: 'rule',
        evidence: 'tcs-global-internship-offer.wixsite.com',
        detail: 'Multiple hyphenated brand keywords on an unrelated root domain frequently signal impersonation.',
      },
    ],
    positiveSignals: ['Uses HTTPS transport encryption (does not prove sender legitimacy).'],
    recommendedSteps: [
      'Avoid entering personal details, phone numbers, or resume PDFs on this third-party portal.',
      'Cross-check active roles directly via the company’s official careers website.',
    ],
    limitations: [
      'Live web search verifies public domain presence and indexed mentions; the tool does not directly crawl private form submissions or execute page scripts.',
    ],
    breakdown: {
      clientRuleScore: 66,
      aiScore: 69,
      clientRuleWeight: 0.35,
      aiWeight: 0.65,
      finalScore: 68,
      ruleFindings: [
        {
          id: 'free-host-url',
          category: 'Domain Structure',
          title: 'Hosted on free site builder or URL shortener',
          severity: 'medium',
          weight: 16,
          evidence: 'tcs-global-internship-offer.wixsite.com',
          explanation: 'Free landing-page builders obscure true ownership.',
        },
        {
          id: 'lookalike-subdomain-pattern',
          category: 'Domain Structure',
          title: 'Potential lookalike or hyphenated domain pattern',
          severity: 'high',
          weight: 20,
          evidence: 'tcs-global-internship-offer.wixsite.com',
          explanation: 'Brand-stuffed domains often mimic official portals.',
        },
        {
          id: 'personal-email-mnc',
          category: 'Sender Identity',
          title: 'Personal email domain associated with well-known brand',
          severity: 'critical',
          weight: 30,
          evidence: 'tcs.campus.selection@gmail.com referencing "tcs"',
          explanation: 'Large firms use verified corporate email domains.',
        },
      ],
    },
    inputSnapshot: {
      label: 'Job URL (Sample)',
      contentPreview: 'https://tcs-global-internship-offer.wixsite.com/portal-verify',
      url: 'https://tcs-global-internship-offer.wixsite.com/portal-verify',
      companyName: 'TCS',
      recruiterEmail: 'tcs.campus.selection@gmail.com',
    },
    domainVerification: {
      claimedCompany: 'TCS (Tata Consultancy Services)',
      officialDomainFound: 'tcs.com',
      emailDomainMatch: 'mismatch',
      careerPagePresence: 'suspicious',
      scamReportsFound: 'unknown',
      notes: 'Target URL hostname does not belong to the official corporate domain family.',
    },
    groundedSources: [
      { url: 'https://www.tcs.com/careers', title: 'TCS Official Careers' },
    ],
    isSample: true,
  },
  {
    id: 'sample-scan-003',
    createdAt: '2026-12-26T09:22:00.000Z',
    type: 'document',
    title: 'Northwind Systems — Software Intern Offer',
    subjectLabel: 'sample_standard_offer_letter.png',
    riskScore: 12,
    riskLevel: 'Low',
    confidence: 'Medium',
    summary:
      'The uploaded sample document shows low risk indicators. It references a multi-stage technical interview, specifies a clear reporting manager and start date, provides a corporate email domain, and explicitly states that no fees are requested.',
    evidenceBasedExplanation:
      'Visual and textual inspection found consistent layout, standard employment phrasing, and an absence of urgent financial demands or off-platform contact requests. Candidates should still confirm any unfamiliar company’s legal registration independently before signing.',
    warningSigns: [],
    positiveSignals: [
      'States a standard two-round technical interview preceded the offer.',
      'Explicitly mentions no fees, deposits, or sensitive PINs are requested.',
      'Includes clear compensation cadence, reporting manager, and decision deadline.',
    ],
    recommendedSteps: [
      'Confirm the corporate domain matches the email header of the original delivery message.',
      'Verify the named engineering manager and recruiter on LinkedIn or official company directories.',
    ],
    limitations: [
      'Visual review inspects image contents only and cannot cryptographically verify PDF digital signatures.',
    ],
    breakdown: {
      clientRuleScore: 0,
      aiScore: 14,
      clientRuleWeight: 0.15,
      aiWeight: 0.85,
      finalScore: 12,
      ruleFindings: [],
    },
    inputSnapshot: {
      label: 'Offer Document (Sample)',
      contentPreview: 'sample_standard_offer_letter.png · PNG image',
      fileName: 'sample_standard_offer_letter.png',
      fileMimeType: 'image/png',
    },
    extractedHighlights: {
      roleTitle: 'Software Engineering Intern',
      companyName: 'Northwind Systems Inc.',
      compensationMentioned: '$48.00/hour',
      contactChannel: 'Corporate email domain',
      feeMentioned: 'None mentioned',
    },
    isSample: true,
  },
];
