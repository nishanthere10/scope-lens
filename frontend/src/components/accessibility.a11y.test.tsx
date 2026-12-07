import { render, screen } from '@testing-library/react';
import { axe } from 'jest-axe';
import { RequestPane } from '@/components/RequestPane';
import { PointsPanel } from '@/components/PointsPanel';
import { BriefEditor } from '@/components/BriefEditor';
import { FollowupComposer, FollowupDiffPanel } from '@/components/Followup';
import { ExportBar } from '@/components/ExportBar';
import { AnalyzerWorkspace } from '@/components/AnalyzerWorkspace';
import { vi } from 'vitest';

// Mock the useAnalyzer hook
vi.mock('@/lib/useAnalyzer', () => ({
  useAnalyzer: () => ({
    requestText: '',
    setRequestText: vi.fn(),
    requestType: 'website',
    setRequestType: vi.fn(),
    isAnalyzing: false,
    elapsedMs: 0,
    response: null,
    error: null,
    apiReady: true,
    stale: false,
    pipeState: () => 'pending' as const,
    analyze: vi.fn(),
    analyzeFollowup: vi.fn(),
    loadExample: vi.fn(),
    followupDiff: null,
    dismissFollowup: vi.fn(),
    highlight: null,
    setHighlight: vi.fn(),
    brief: [],
    checklist: [],
    questions: [],
    pushEdit: vi.fn(),
    undoEdit: vi.fn(),
    redoEdit: vi.fn(),
    canUndo: false,
    canRedo: false,
  }),
}));

describe('Accessibility tests', () => {
  const mockHighlight = { quote: 'modern website', start: 10, end: 24 };
  const mockSlots = [
    { id: 'deliverables', name: 'Deliverables', status: 'Confirmed', quote: 'website', explanation: 'Deliverable type stated', question: 'What?', blocker: true, rank: 1, category: 'scope', quote_start: 10, quote_end: 17, source: 'rule' },
    { id: 'pages', name: 'Pages', status: 'Unclear', quote: 'modern', explanation: 'Vague term', question: 'Which pages?', blocker: true, rank: 2, category: 'scope', quote_start: 10, quote_end: 16, source: 'lexicon' },
    { id: 'features', name: 'Features', status: 'Missing', quote: null, explanation: null, question: 'What features?', blocker: true, rank: 3, category: 'scope', quote_start: null, quote_end: null, source: null },
    { id: 'content_owner', name: 'Content Owner', status: 'Missing', quote: null, explanation: null, question: 'Who provides content?', blocker: false, rank: 5, category: 'content', quote_start: null, quote_end: null, source: null },
    { id: 'assets', name: 'Assets', status: 'Missing', quote: null, explanation: null, question: 'What assets?', blocker: false, rank: 6, category: 'content', quote_start: null, quote_end: null, source: null },
    { id: 'deadline', name: 'Deadline', status: 'Unclear', quote: 'quickly', explanation: 'Vague timeline', question: 'When?', blocker: true, rank: 4, category: 'deadline', quote_start: 20, quote_end: 27, source: 'lexicon' },
    { id: 'budget', name: 'Budget', status: 'Missing', quote: null, explanation: null, question: 'What budget?', blocker: false, rank: 7, category: 'budget', quote_start: null, quote_end: null, source: null },
    { id: 'acceptance', name: 'Acceptance', status: 'Missing', quote: null, explanation: null, question: 'Acceptance criteria?', blocker: false, rank: 8, category: 'scope', quote_start: null, quote_end: null, source: null },
    { id: 'approver', name: 'Approver', status: 'Missing', quote: null, explanation: null, question: 'Who approves?', blocker: false, rank: 9, category: 'scope', quote_start: null, quote_end: null, source: null },
    { id: 'revisions', name: 'Revisions', status: 'Missing', quote: null, explanation: null, question: 'How many revisions?', blocker: false, rank: 10, category: 'scope', quote_start: null, quote_end: null, source: null },
    { id: 'hosting', name: 'Hosting', status: 'Missing', quote: null, explanation: null, question: 'Where hosted?', blocker: false, rank: 11, category: 'content', quote_start: null, quote_end: null, source: null },
    { id: 'maintenance', name: 'Maintenance', status: 'Missing', quote: null, explanation: null, question: 'Maintenance plan?', blocker: false, rank: 12, category: 'content', quote_start: null, quote_end: null, source: null },
  ];

  const mockPoints = [
    { slot_id: 'deliverables', status: 'Confirmed', quote: 'website', explanation: 'Deliverable type stated', quote_start: 10, quote_end: 17, source: 'rule' },
    { slot_id: 'pages', status: 'Unclear', quote: 'modern', explanation: 'Vague term', quote_start: 10, quote_end: 16, source: 'lexicon' },
    { slot_id: 'deadline', status: 'Unclear', quote: 'quickly', explanation: 'Vague timeline', quote_start: 20, quote_end: 27, source: 'lexicon' },
  ];

  const mockLexiconFlags = [
    { term: 'modern', decision: 'which look/style is meant', category: 'style', matched_text: 'modern', start: 10, end: 16 },
    { term: 'quickly', decision: 'what timeline/deadline is expected', category: 'deadline', matched_text: 'quickly', start: 20, end: 27 },
  ];

  const mockCompleteness = {
    score: 13.0,
    confirmed_blockers: 1,
    total_blockers: 4,
    confirmed_scope: 1,
    total_scope: 4,
    confirmed_deadline: 0,
    total_deadline: 1,
    confirmed_style: 0,
    total_style: 1,
    confirmed_content: 0,
    total_content: 2,
    confirmed_budget: 0,
    total_budget: 1,
  };

  const mockBrief = [
    { title: 'Scope', content: '- **Deliverables** - website\n- **Pages** - To be confirmed\n- **Features** - To be confirmed' },
    { title: 'Deadline', content: '- **Deadline** - To be confirmed' },
  ];

  const mockChecklist = [
    { text: 'Deliverables: website', done: true },
    { text: 'Pages: To be confirmed', done: false },
    { text: 'Features: To be confirmed', done: false },
    { text: 'Deadline: To be confirmed', done: false },
  ];

  const mockQuestions = [
    { text: 'Which pages or screens are needed, and what is the purpose of each?', slot_id: 'pages', rank: 1 },
    { text: 'What is the hard deadline or target launch date?', slot_id: 'deadline', rank: 2 },
    { text: 'What do you mean by "modern"? Which look/style is meant — can you share a reference?', slot_id: 'style', rank: 3 },
  ];

  const mockResponse = {
    points: mockPoints,
    slots: mockSlots,
    completeness: mockCompleteness,
    brief: mockBrief,
    checklist: mockChecklist,
    questions: mockQuestions,
    lexicon_flags: mockLexiconFlags,
    audit_id: 'test-audit-id',
    note: null,
  };

  test('RequestPane has no accessibility violations', async () => {
    const { container } = render(
      <RequestPane
        requestText="Build a modern website quickly."
        onTextChange={vi.fn()}
        onAnalyze={vi.fn()}
        isAnalyzing={false}
        highlight={null}
        onClearHighlight={vi.fn()}
        examples={[]}
      />
    );
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  test('RequestPane with highlight has no accessibility violations', async () => {
    const { container } = render(
      <RequestPane
        requestText="Build a modern website quickly."
        onTextChange={vi.fn()}
        onAnalyze={vi.fn()}
        isAnalyzing={false}
        highlight={mockHighlight}
        onClearHighlight={vi.fn()}
        examples={[]}
      />
    );
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  test('PointsPanel has no accessibility violations', async () => {
    const { container } = render(
      <PointsPanel
        slots={mockSlots}
        points={mockPoints}
        onHighlight={vi.fn()}
        onAskQuestion={vi.fn()}
        highlightedQuote={null}
      />
    );
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  test('PointsPanel with highlighted quote has no accessibility violations', async () => {
    const { container } = render(
      <PointsPanel
        slots={mockSlots}
        points={mockPoints}
        onHighlight={vi.fn()}
        onAskQuestion={vi.fn()}
        highlightedQuote="website"
      />
    );
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  test('BriefEditor has no accessibility violations', async () => {
    const { container } = render(
      <BriefEditor
        brief={mockBrief}
        checklist={mockChecklist}
        questions={mockQuestions}
        onBriefChange={vi.fn()}
        onChecklistChange={vi.fn()}
        onQuestionsChange={vi.fn()}
      />
    );
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  test('FollowupComposer has no accessibility violations', async () => {
    const { container } = render(
      <FollowupComposer
        requestText="Build a modern website quickly."
        disabled={false}
        diff={null}
        onMerge={vi.fn()}
      />
    );
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  test('FollowupDiffPanel has no accessibility violations', async () => {
    const mockDiff = {
      answers: 'Home, Menu, Contact. Launch by March 15. Budget $10k.',
      changes: [
        { id: 'pages', name: 'Pages', before: 'Missing', after: 'Confirmed' },
        { id: 'deadline', name: 'Deadline', before: 'Unclear', after: 'Confirmed' },
      ],
      stillOpen: [
        { id: 'features', name: 'Features', blocker: true },
        { id: 'content_owner', name: 'Content Owner', blocker: false },
      ],
      confirmedDelta: 2,
    };
    const { container } = render(
      <FollowupDiffPanel diff={mockDiff} onDismiss={vi.fn()} />
    );
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  test('ExportBar has no accessibility violations', async () => {
    const { container } = render(
      <ExportBar
        response={mockResponse}
        brief={mockBrief}
        checklist={mockChecklist}
        questions={mockQuestions}
        requestText="Build a modern website quickly."
        followupDiff={null}
      />
    );
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  test('AnalyzerWorkspace has no accessibility violations', async () => {
    const { container } = render(<AnalyzerWorkspace />);
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});