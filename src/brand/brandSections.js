/**
 * Brand workspace section definitions (Company → Brand Guidelines / Brand Kit / Target Market).
 *
 * Each area saves to `clientPortalToolSaves` under its own toolId, so clients and
 * staff share one record per client:
 *   { sections: { [sectionId]: { text, colors?, updatedAt, updatedByEmail } } }
 *
 * Section shape:
 *   id          stable key (never rename once data exists)
 *   title       heading
 *   description what the section is for
 *   ideas       prompts for what to include (shown as a checklist-style hint)
 *   placeholder textarea placeholder
 *   type        'text' (default) | 'colors'
 *   uploads     true to allow file uploads (logos etc.), saved as `files`
 */

export const BRAND_AREAS = [
  {
    id: 'guidelines',
    toolId: 'brand_guidelines',
    title: 'Brand Guidelines',
    blurb:
      'Who the brand is, how it sounds and the rules every piece of marketing follows. This is the reference Ignite works from for everything we create.',
  },
  {
    id: 'kit',
    toolId: 'brand_kit',
    title: 'Brand Kit',
    blurb:
      'Logos, colours, fonts, imagery and the files that make the brand look consistent everywhere.',
  },
  {
    id: 'target',
    toolId: 'target_market',
    title: 'Target Market',
    blurb:
      'Who you serve, what they need and how they decide. Pairs with the BrandScript to shape every message.',
  },
];

export const BRAND_SECTIONS = {
  guidelines: [
    {
      id: 'overview',
      title: 'Brand overview',
      description: 'A short snapshot of the business that anyone new to the brand can read in a minute.',
      ideas: [
        'What you do and who you do it for',
        'Where you operate (service area)',
        'Year founded, team size, owners or key people',
        'What makes you different in one or two sentences',
      ],
      placeholder: 'e.g. We are a family-owned home inspection company serving Durham Region since 2017…',
    },
    {
      id: 'mission',
      title: 'Mission',
      description: 'Why the business exists and what it does for customers every day.',
      ideas: ['Who you help', 'What you help them do', 'How you do it differently', 'Keep it to one or two sentences'],
      placeholder: 'Our mission is to…',
    },
    {
      id: 'vision',
      title: 'Vision',
      description: 'Where the business is heading over the next 3 to 10 years.',
      ideas: ['What success looks like long term', 'Growth goals (new services, regions, team)', 'The reputation you want to have'],
      placeholder: 'In five years we want to be…',
    },
    {
      id: 'values',
      title: 'Core values',
      description: 'The principles behind decisions, hiring and how customers are treated.',
      ideas: ['3 to 6 values', 'A one-line meaning for each', 'An example of the value in action'],
      placeholder: 'Honesty: we tell clients what we find, even when it is not what they want to hear…',
    },
    {
      id: 'story',
      title: 'Brand story',
      description: 'How and why the business started. Real stories build trust faster than claims.',
      ideas: ['The founder’s background', 'The moment or problem that started it', 'Milestones since then', 'What still drives the team today'],
      placeholder: 'It started when…',
    },
    {
      id: 'promise',
      title: 'Brand promise',
      description: 'What customers can always count on from you.',
      ideas: ['Service guarantees', 'Response or turnaround times', 'What happens after the job is done'],
      placeholder: 'Every client gets…',
    },
    {
      id: 'positioning',
      title: 'Positioning and differentiators',
      description: 'Why someone should choose you over the alternatives.',
      ideas: ['Your unique strengths', 'Certifications, experience, equipment', 'How you compare to competitors (without naming them in marketing)', 'Your one-line positioning statement'],
      placeholder: 'Unlike most…, we…',
    },
    {
      id: 'architecture',
      title: 'Brand architecture',
      description: 'How the main brand, sub-brands, divisions and service lines relate to each other.',
      ideas: ['Master brand and sub-brands', 'Which logo and name each one uses', 'Who each one is for', 'Retired or legacy names'],
      placeholder: 'Main brand: … Sub-brands: …',
    },
    {
      id: 'personality',
      title: 'Brand personality',
      description: 'If the brand were a person, how would people describe it?',
      ideas: ['3 to 5 personality traits', 'What the brand is and is not (e.g. friendly, not goofy)', 'Brands or people with a similar feel'],
      placeholder: 'We are… We are not…',
    },
    {
      id: 'voice',
      title: 'Voice and tone',
      description: 'How the brand sounds in writing and on camera.',
      ideas: ['Formal or casual', 'Use of humour', 'Writing rules (contractions, jargon, sentence length)', 'How tone changes by channel or situation'],
      placeholder: 'We write like a knowledgeable friend…',
    },
    {
      id: 'messaging',
      title: 'Key messages and taglines',
      description: 'The phrases and messages the brand repeats everywhere.',
      ideas: ['Primary tagline and slogans', 'Elevator pitch', 'Approved phrases', 'Messages for each audience'],
      placeholder: 'Tagline: … Elevator pitch: …',
    },
    {
      id: 'avoid',
      title: 'Words and phrases to avoid',
      description: 'Language that is off-brand, retired, inaccurate or risky.',
      ideas: ['Retired taglines', 'Claims you cannot back up', 'Competitor names', 'Words that sound off-brand'],
      placeholder: 'Don’t say…',
    },
    {
      id: 'proof',
      title: 'Proof points',
      description: 'Facts that back up your claims. Include the source and date so they stay accurate.',
      ideas: ['Review count and rating', 'Years in business, jobs completed', 'Certifications and memberships', 'Awards and media mentions', 'Testimonials you are allowed to quote'],
      placeholder: '1,100+ five-star Google reviews (Dec 2026)…',
    },
    {
      id: 'services',
      title: 'Services and offers',
      description: 'What you sell and how each service should be described.',
      ideas: ['Core services and add-ons', 'Pricing rules (e.g. no prices in social posts)', 'Current promotions and offer rules', 'Services you do not offer'],
      placeholder: 'Core services: …',
    },
    {
      id: 'social',
      title: 'Social media guidelines',
      description: 'How the brand shows up on social media.',
      ideas: ['Platforms and the role of each', 'Caption style, hashtags and tagging', 'Photo and video rules', 'How to reply to comments and reviews', 'What never gets posted'],
      placeholder: 'Instagram: field videos and reels…',
    },
    {
      id: 'content',
      title: 'Content pillars',
      description: 'The main themes the brand talks about.',
      ideas: ['3 to 6 pillars', 'Who each pillar is for', 'Example post or article ideas for each'],
      placeholder: 'Education: …',
    },
    {
      id: 'channels',
      title: 'Channels',
      description: 'Where marketing happens and what each channel is for.',
      ideas: ['Website, blog, email, ads, Google Business Profile, print', 'Frequency for each', 'Goals and who manages them'],
      placeholder: 'Email: monthly newsletter plus…',
    },
    {
      id: 'calendar',
      title: 'Marketing calendar anchors',
      description: 'Seasonal moments, events and dates the marketing plan should work around.',
      ideas: ['Busy and slow seasons', 'Holidays and awareness months that fit', 'Community events and sponsorships', 'Launches and anniversaries'],
      placeholder: 'January: … February: …',
    },
    {
      id: 'compliance',
      title: 'Compliance and claims',
      description: 'Legal, regulatory and industry rules that marketing has to follow.',
      ideas: ['Licensing or certification wording', 'Health, safety or financial claims', 'Contest and review-incentive rules', 'Privacy and permission to use photos'],
      placeholder: 'We say "certified", never "licensed"…',
    },
    {
      id: 'governance',
      title: 'Approvals and governance',
      description: 'Who signs off on what, and how this document stays current.',
      ideas: ['Who approves content', 'Turnaround expectations', 'How often this document is reviewed', 'Who to contact with brand questions'],
      placeholder: 'All posts go to … for approval…',
    },
  ],

  kit: [
    {
      id: 'primary_logo',
      uploads: true,
      title: 'Primary logo',
      description: 'The main logo and when to use it.',
      ideas: ['Upload the main logo (SVG or PNG with a transparent background is best)', 'Where the master files live (link)', 'File formats available (SVG, PNG, EPS, AI)', 'Where it should always appear'],
      placeholder: 'Notes on the main logo, where the master files live and when to use it…',
    },
    {
      id: 'logo_variations',
      uploads: true,
      title: 'Logo variations',
      description: 'Other versions of the logo and sub-brand logos.',
      ideas: ['Upload horizontal, stacked and icon-only versions', 'Light and dark background versions', 'Sub-brand or division logos', 'Retired logos not to use (say so in the notes)'],
      placeholder: 'Which version is which and when to use each…',
    },
    {
      id: 'logo_rules',
      title: 'Logo usage rules',
      description: 'How the logo can and can’t be used.',
      ideas: ['Minimum size and clear space', 'Approved backgrounds', 'No stretching, recolouring or redrawing', 'Co-branding with partners'],
      placeholder: 'Always keep clear space equal to…',
    },
    {
      id: 'colors',
      type: 'colors',
      title: 'Colour palette',
      description: 'Brand colours with exact values so every designer and tool matches.',
      ideas: ['Primary and secondary colours', 'HEX values (add RGB or CMYK for print in the notes)', 'What each colour is used for', 'Background and text colours'],
      placeholder: 'Notes on colour use…',
    },
    {
      id: 'typography',
      title: 'Typography',
      description: 'The fonts used for headings, body text and print.',
      ideas: ['Heading and body fonts', 'Web-safe fallbacks for email', 'Print fonts', 'Sizes and weights'],
      placeholder: 'Headings: Poppins Bold. Body: Inter…',
    },
    {
      id: 'imagery',
      title: 'Photography and imagery',
      description: 'The look and feel of photos and video.',
      ideas: ['Real team and job photos vs stock', 'Lighting, editing and filters', 'Rules for AI images', 'Photos that are off-brand'],
      placeholder: 'Real team photos only…',
    },
    {
      id: 'graphics',
      title: 'Graphic elements and icons',
      description: 'Shapes, patterns, icons and other visual building blocks.',
      ideas: ['Icon style', 'Patterns, textures or shapes', 'Badges and seals', 'Infographic style'],
      placeholder: 'Flat icons in brand orange…',
    },
    {
      id: 'templates',
      title: 'Templates',
      description: 'Ready-made designs the team reuses.',
      ideas: ['Social post templates (Canva links)', 'Email templates', 'Presentation and report templates', 'Ad templates'],
      placeholder: 'Canva brand kit: [link]…',
    },
    {
      id: 'print',
      title: 'Print and signage',
      description: 'Physical brand materials and their current versions.',
      ideas: ['Business cards', 'Brochures and flyers', 'Vehicle wraps and signage', 'Uniforms and merchandise', 'Which versions are current or retired'],
      placeholder: 'Brochure (2026 version): [link]…',
    },
    {
      id: 'asset_links',
      title: 'Asset locations',
      description: 'Where every brand file lives so nobody has to hunt for it.',
      ideas: ['Google Drive or Dropbox folders', 'Canva brand kit', 'Photo library', 'Who to ask for files'],
      placeholder: 'Logos: [Drive link]. Photos: [link]…',
    },
  ],

  target: [
    {
      id: 'ideal_customer',
      title: 'Ideal customer summary',
      description: 'A short description of the best-fit customer.',
      ideas: ['Who they are in one or two sentences', 'Why they are a great fit', 'What they buy most'],
      placeholder: 'Our best customers are…',
    },
    {
      id: 'segments',
      title: 'Customer segments',
      description: 'The different groups you sell to, from most to least important.',
      ideas: ['Primary and secondary segments', 'Rough share of revenue for each', 'Referral partners vs end customers'],
      placeholder: '1. First-time home buyers… 2. Realtors…',
    },
    {
      id: 'demographics',
      title: 'Demographics',
      description: 'The facts about who your customers are.',
      ideas: ['Age range, life stage, household', 'Income or budget', 'Job titles or industries (B2B)', 'Location'],
      placeholder: 'Ages 28–45, buying their first or second home…',
    },
    {
      id: 'psychographics',
      title: 'Psychographics',
      description: 'How they think and feel, and what they care about.',
      ideas: ['Values and priorities', 'Fears and worries', 'Attitudes toward your industry', 'Lifestyle and interests'],
      placeholder: 'They worry about making a costly mistake…',
    },
    {
      id: 'pain_points',
      title: 'Problems and pain points',
      description: 'The problems that send them looking for you.',
      ideas: ['External problem (the practical issue)', 'Internal problem (how it makes them feel)', 'Frustrations with other providers'],
      placeholder: 'They need… and they feel…',
    },
    {
      id: 'goals',
      title: 'Goals and desires',
      description: 'What they want to achieve and how success feels to them.',
      ideas: ['The result they want', 'What they want to avoid', 'How their life is better after working with you'],
      placeholder: 'They want to buy with confidence…',
    },
    {
      id: 'triggers',
      title: 'Buying triggers',
      description: 'The events or moments that make them ready to buy.',
      ideas: ['Life events (moving, renovating, selling)', 'Seasonal triggers', 'Problems that suddenly show up', 'Deadlines'],
      placeholder: 'An accepted offer with a 5-day condition…',
    },
    {
      id: 'objections',
      title: 'Objections and hesitations',
      description: 'What stops them from buying, and how you answer it.',
      ideas: ['Price', 'Timing', 'Trust or past bad experiences', 'Your answer to each objection'],
      placeholder: 'Objection: "It costs too much." Answer: …',
    },
    {
      id: 'decision',
      title: 'Decision process and influencers',
      description: 'How they choose and who has a say.',
      ideas: ['Who makes the final call', 'Who influences them (partners, Realtors, family)', 'How long they take to decide', 'What they compare'],
      placeholder: 'Most clients are referred by their Realtor…',
    },
    {
      id: 'where',
      title: 'Where they spend time',
      description: 'Where to reach them online and offline.',
      ideas: ['Social platforms', 'Websites, search terms and review sites', 'Local events and groups', 'Publications or podcasts'],
      placeholder: 'Google search, Instagram, local Facebook groups…',
    },
    {
      id: 'competitors',
      title: 'Competitors and alternatives',
      description: 'Who else they might choose, including doing nothing.',
      ideas: ['Main competitors', 'DIY or doing nothing', 'What competitors do well and poorly', 'How you win'],
      placeholder: 'Main alternatives: …',
    },
  ],
};

export function sectionsForArea(areaId) {
  return BRAND_SECTIONS[areaId] || [];
}

export function areaById(areaId) {
  return BRAND_AREAS.find((a) => a.id === areaId) || null;
}

/** True when a saved section has meaningful content. */
export function sectionHasContent(def, saved) {
  if (!saved) return false;
  if (def?.uploads && Array.isArray(saved.files) && saved.files.length) return true;
  if (def?.type === 'colors') {
    const colors = Array.isArray(saved.colors) ? saved.colors : [];
    return colors.some((c) => String(c?.hex || '').trim()) || !!String(saved.text || '').trim();
  }
  return !!String(saved.text || '').trim();
}

export function normalizeHex(raw) {
  let v = String(raw || '').trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(v)) v = v.split('').map((c) => c + c).join('');
  return /^[0-9a-f]{6}$/i.test(v) ? `#${v.toUpperCase()}` : '';
}

/** Plain-text summary of a saved area, used as AI context and for export. */
export function areaToMarkdown(areaId, sections) {
  const area = areaById(areaId);
  const defs = sectionsForArea(areaId);
  const lines = [`# ${area?.title || areaId}`, ''];
  for (const def of defs) {
    const saved = sections?.[def.id];
    if (!sectionHasContent(def, saved)) continue;
    lines.push(`## ${def.title}`, '');
    if (def.type === 'colors') {
      for (const c of saved.colors || []) {
        const hex = normalizeHex(c?.hex);
        if (!hex) continue;
        lines.push(`- ${c.name || 'Colour'}: ${hex}${c.use ? ` (${c.use})` : ''}`);
      }
      if (saved.colors?.length) lines.push('');
    }
    if (Array.isArray(saved.files) && saved.files.length) {
      for (const f of saved.files) lines.push(`- [${f.name || 'File'}](${f.url})`);
      lines.push('');
    }
    if (String(saved.text || '').trim()) lines.push(String(saved.text).trim(), '');
  }
  return lines.join('\n').trim();
}

/** Compact BrandScript (Customer Journey Builder) summary for AI context and display. */
export function brandScriptSummary(journey) {
  const d = journey?.data;
  if (!d || typeof d !== 'object') return '';
  const pick = (stepId, labels) => {
    const inputs = d?.[stepId]?.inputs || {};
    return Object.entries(labels)
      .map(([k, label]) => {
        const v = String(inputs[k] || '').trim();
        return v ? `${label}: ${v}` : '';
      })
      .filter(Boolean);
  };
  const out = [
    ...pick('target', { idealCustomer: 'Ideal customer', urgentDesire: 'Urgent desire', triedAndTired: 'Tried and tired of' }),
    ...pick('character', { specificResult: 'Wants', visualSuccess: 'Success looks like', emotionalMeaning: 'Why it matters' }),
    ...pick('problem', { external: 'External problem', internal: 'Internal problem', philosophical: 'Philosophical problem' }),
    ...pick('guide', { empathy: 'Empathy', authority: 'Authority', method: 'Method' }),
    ...pick('plan', { step1: 'Plan step 1', step2: 'Plan step 2', step3: 'Plan step 3' }),
    ...pick('cta', { primary: 'Direct call to action', secondary: 'Transitional call to action' }),
    ...pick('success', { immediateChange: 'Success', identityShift: 'Identity shift' }),
    ...pick('failure', { doNothing: 'Failure (if they do nothing)' }),
  ];
  const fin = d?.final?.output || {};
  if (fin.tagline) out.push(`Tagline: ${fin.tagline}`);
  if (fin.elevatorPitch) out.push(`Elevator pitch: ${fin.elevatorPitch}`);
  return out.join('\n');
}
