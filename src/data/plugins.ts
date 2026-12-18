import { PluginConfig } from '../types/chat';

export const BUILTIN_PLUGINS: PluginConfig[] = [
  {
    id: 'strict-sources',
    name: 'Source Grounding (NotebookLM)',
    description:
      'Forces strict grounding in your enabled Sources drawer with inline [Source: Title] citations.',
    icon: 'BookOpenCheck',
    category: 'Research',
    systemInstruction:
      'When Knowledge Base Sources are provided in context, strictly prioritize facts from those sources. Cite specific sources inline like [Source: Document Title]. If information is not in the sources, explicitly mention that it comes from general knowledge.',
  },
  {
    id: 'code-architect',
    name: 'Code Architect',
    description:
      'Produces clean modular code, type safety, edge-case checks, and concise copy-ready blocks.',
    icon: 'Code2',
    category: 'Coding',
    systemInstruction:
      'Act as a senior software architect. Write clean, modular, production-ready code with clear language tags on every fenced block. Highlight edge cases briefly and avoid boilerplate filler.',
  },
  {
    id: 'socratic-tutor',
    name: 'iPad Study Tutor',
    description:
      'Explains concepts clearly step-by-step and checks understanding with mini quiz questions.',
    icon: 'GraduationCap',
    category: 'Study',
    systemInstruction:
      'Act as an encouraging study tutor. Break complex ideas into digestible steps, use helpful analogies, and finish with 1-2 short practice or reflection questions to reinforce learning.',
  },
  {
    id: 'visual-mapper',
    name: 'Visual Diagrams & Tables',
    description:
      'Automatically organizes comparisons into clean Markdown tables and ASCII/flow visuals.',
    icon: 'Network',
    category: 'Formatting',
    systemInstruction:
      'Whenever comparing options, explaining processes, or mapping relationships, include structured Markdown tables, clear hierarchy headings, or clean flow diagrams.',
  },
  {
    id: 'concise-brief',
    name: 'Executive Brief',
    description: 'Leads with a crisp 2-line TL;DR followed by scannable bullet points.',
    icon: 'Zap',
    category: 'Formatting',
    systemInstruction:
      'Be concise and high-signal. Start with a short **TL;DR** summary, then use scannable bullet points with bold lead-ins. Avoid fluff or repetitive introductions.',
  },
  {
    id: 'wikipedia-lookup',
    name: 'Wikipedia Quick Context',
    description:
      'Automatically fetches live Wikipedia summary context for key topics in your prompt (requires network).',
    icon: 'Globe',
    category: 'Research',
    builtInTool: 'wikipedia',
    systemInstruction:
      'Live Wikipedia reference excerpts may be appended below when relevant. Use them to verify dates, definitions, and factual background.',
  },
  {
    id: 'math-calculator',
    name: 'Exact Math Evaluator',
    description:
      'Evaluates mathematical expressions locally in-browser and provides exact results as context.',
    icon: 'Calculator',
    category: 'Study',
    builtInTool: 'calculator',
    systemInstruction:
      'Exact locally computed expression results may be supplied alongside the user prompt; verify and show clean KaTeX LaTeX steps using $$...$$ or $...$.',
  },
];
