// The only place portfolio facts live. Everything here comes from Hammad's
// previous site; nothing is inferred. ResortPass has no bullet points yet.

export const person = {
  name: 'Hammad Shahid',
  title: 'Platform Engineer',
  company: 'ResortPass',
  summary: 'I build scalable backend APIs, immersive frontends, and AI-powered observability platforms. Based in New York City.',
  email: 'hammadshahid22@gmail.com',
  phone: '929-255-5622',
};

export const links = [
  { id: 'linkedin', label: 'LinkedIn', text: 'linkedin.com/in/shahid-hammad', url: 'https://linkedin.com/in/shahid-hammad', icon: 'people' },
  { id: 'github', label: 'GitHub', text: 'github.com/hammad-22', url: 'https://github.com/hammad-22', icon: 'code' },
  { id: 'x', label: 'X', text: '@hammadfilm', url: 'https://x.com/hammadfilm', icon: 'chat' },
  { id: 'email', label: 'Email', text: 'hammadshahid22@gmail.com', url: 'mailto:hammadshahid22@gmail.com', icon: 'mail' },
];

export const experience = [
  { company: 'ResortPass', role: 'Platform Engineer', dates: 'May 2026 - Present', place: '', bullets: [] },
  {
    company: 'Capital One', role: 'Senior Software Engineer, Enterprise Observability', dates: '2022 - 2026', place: 'New York, NY',
    bullets: [
      "Led observability rollout for Capital One's $35B Discover Financial acquisition, implementing APM-level tracing and comprehensive monitoring across distributed banking services supporting 5M+ customers and $10B+ daily transactions.",
      'Built and scaled a full-stack AI-powered reliability platform (React, TypeScript, Node.js, Python, PostgreSQL, Snowflake) aggregating telemetry from CloudWatch, Splunk, and New Relic; embedded LLM-based summarization (AWS Bedrock) to surface plain-language reliability insights and automated scoring across 20+ enterprise banking teams.',
      'Acted as an internal forward-deployed AI engineer, partnering with 15+ product and platform teams to identify high-value AI use cases, translate business workflows into AI solution designs, and ship production agents and tooling, reducing SEV incidents by 35% across partner teams.',
      'Designed and shipped an AI agent that analyzes application reliability scores and generates personalized, context-aware recommendations for engineering teams on how to improve system health, translating raw telemetry into actionable guidance without requiring manual triage.',
      'Reduced false-positive PagerDuty alerts by 50% by designing and deploying a context-aware alert suppression platform (TypeScript, Node, PostgreSQL) that eliminated 90+ engineering hours per month across the enterprise.',
      'Accelerated team development velocity by 25% by pioneering AI-assisted engineering workflows using Claude Code, Cursor, and Copilot for automated code generation, debugging, & technical documentation.',
    ],
  },
  {
    company: 'Capital One', role: 'Android Engineer, Eno AI Assistant', dates: '2021 - 2022', place: '',
    bullets: [
      'Delivered bi-weekly releases to millions of active users by building customer-facing features for Capital One’s AI assistant (Kotlin, Jetpack Compose, XML), reducing mean customer issue resolution time by 35% by streamlining self-service workflows.',
      'Reduced fraudulent transaction exposure by 18% and improved transaction categorization accuracy to 94% by integrating AI-driven fraud detection and NLP-powered categorization into mobile workflows handling 2M+ daily user interactions.',
      'Led development of Eno Search and Eno Translate for Android, driving 40% feature adoption within 3 months.',
      'Migrated 60% of the Eno Android frontend from XML to Jetpack Compose, reducing UI build times by 40%.',
    ],
  },
  {
    company: 'Capital One', role: 'Software Engineer, Fraud and Data Platforms', dates: '2020 - 2021', place: '',
    bullets: [
      'Improved fraud detection latency by 50% by building data ingestion and transformation pipelines (Java Spark, AWS SQS, Lambda, Neptune) processing 10M+ daily transactions, replacing a legacy batch system and enabling sub-5-minute detection.',
      'Increased deployment frequency from 2x/week to 8x/week and reduced deployment failures by 70% by designing and automating CI/CD pipelines for data services using Jenkins and CloudFormation.',
      'Reduced fraud investigation time from 1.5 hours to 45 minutes by building a full-stack internal application (React, Python, MongoDB) that visualized call center and fraud data.',
    ],
  },
];

export const education = [
  { school: 'University of Illinois Urbana-Champaign', degree: 'Masters in Business Administration - AI & Analytics', dates: '2026 - Present' },
  { school: 'University of Maryland', degree: 'Bachelor of Science in Computer Science, Minor in History', dates: '2017 - 2021' },
];

export const certifications = ['AWS Certified AI Practitioner (2025)', 'Observe Certified (2025)', 'AWS Solutions Architect (2023)'];

export const skills = [
  ['Languages', 'JavaScript, TypeScript, Python, NodeJS, Java, Kotlin, Swift, C, C++'],
  ['Frontend', 'React, Redux, Next.JS, Tailwind CSS, Jetpack Compose, SwiftUI, Vue.js'],
  ['Backend/Cloud', 'Node.js, Spring Boot, FastAPI, Express, AWS (Lambda, ECS, S3, DynamoDB, Bedrock), GCP, Docker, K8s, Jenkins'],
  ['Databases', 'PostgreSQL, MongoDB, DynamoDB, Snowflake, pgvector'],
  ['AI & Data', 'SageMaker, LangChain, RAG, LLM Agents, PyTorch, Prompt Engineering, Claude/Cursor'],
];

export const projects = [
  {
    id: 'emulsion', name: 'Emulsion', site: 'github.com/hammad-22/emulsion', url: 'https://github.com/hammad-22/emulsion', icon: 'film', action: 'View source',
    blurb: 'A free, open-source film lab for iPhone and Mac. Shoot or import RAW and log footage and develop it through a simulated negative → print film process instead of a filter.',
    detail: 'Scene-referred input transforms (ProRAW, Apple Log, S-Log3, LogC, ACEScct, HLG), a photochemical negative/print model, halation and grain, built on Swift, Core Image and Metal.',
    tags: ['Swift', 'Metal', 'Core Image', 'Open Source'],
    resume: 'Free, open-source film lab for iPhone and Mac that develops RAW and log footage through a simulated negative → print film process. Scene-referred input transforms (ProRAW, Apple Log, S-Log3, LogC, ACEScct, HLG), a photochemical negative/print model, halation and grain, built on Swift, Core Image and Metal.',
  },
  {
    id: 'rentback', name: 'RentBack', site: 'rentback.nyc', url: 'https://rentback.nyc', icon: 'house', action: 'Open site',
    blurb: 'A highly-specialized NYC tenant rights platform. Integrating live property data and connecting multiple APIs to power an LLM-driven negotiation engine.',
    detail: 'React/Next.js frontend, Python/FastAPI backend deployed on Google Cloud Run, with a multi-provider LLM pipeline (Groq, OpenAI, Mistral, Ollama). Supports multi-provider LLM routing with graceful fallback.',
    tags: ['Live Data', 'LLMs', 'Next.js', 'FastAPI'],
    resume: 'Built and deployed a production AI-powered rent negotiation platform for NYC renters. React/Next.js frontend, Python/FastAPI backend deployed on Google Cloud Run, with a multi-provider LLM pipeline (Groq, OpenAI, Mistral, Ollama). Supports multi-provider LLM routing with graceful fallback.',
  },
  {
    id: 'foreman', name: 'Foreman', site: 'foreman.build', url: 'https://foreman.build', icon: 'hardhat', action: 'Open site',
    blurb: 'Streamlined construction management tooling engineered for scale and speed. Reimagining legacy workflows with a lightning-fast enterprise SaaS platform.',
    detail: 'LLM-driven cost estimation, automated contract generation, and a RAG pipeline indexing NYC DOB regulations. Core differentiator is an autonomous voice agent that calls suppliers to gather real-time material estimates. Stack: Python/FastAPI, React/Next.js, LangChain, PostgreSQL/pgvector, Twilio, OpenAI Whisper.',
    tags: ['SaaS', 'Enterprise', 'LangChain', 'Voice Agent'],
    resume: 'AI-powered construction budgeting and automation platform for NYC contractors. LLM-driven cost estimation, automated contract generation, and a RAG pipeline indexing NYC DOB regulations. Core differentiator is an autonomous voice agent that calls suppliers to gather real-time material estimates. Stack: Python/FastAPI, React/Next.js, LangChain, PostgreSQL/pgvector, Twilio, OpenAI Whisper.',
  },
];

/** Plain-text version of the resume, used by the file system and the prompt. */
export function resumeText() {
  const out = [person.name.toUpperCase(), `${person.email} | ${person.phone}`, links.slice(0, 3).map((l) => l.text).join(' | '), '', 'EXPERIENCE', ''];
  for (const j of experience) {
    out.push(`${j.company} - ${j.role}`, [j.place, j.dates].filter(Boolean).join(' | '));
    for (const b of j.bullets) out.push(`  * ${b}`);
    out.push('');
  }
  out.push('SIDE PROJECTS', '');
  for (const p of projects) out.push(`${p.name} (${p.site})`, `  ${p.resume}`, '');
  out.push('SKILLS', '', ...skills.map(([k, v]) => `${k}: ${v}`), '', 'EDUCATION & CERTIFICATIONS', '');
  for (const e of education) out.push(`${e.school} - ${e.degree} (${e.dates})`);
  out.push(`Certs: ${certifications.join(', ')}`);
  return out.join('\n');
}
