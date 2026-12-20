import { StartupCoreSchema, StartupPlansSchema } from '../../utils/claude';
import {
    mergeStartupResult, type ResumeAnalysisResult, type RoadmapResult,
    type ScenarioResult, type UpskillCoursesResult,
} from '../../utils/analysis';

export const shared = { saved: true, hit: true, savedAt: '2026-11-10T12:00:00Z' };
export const scenario: ScenarioResult = {
    story: 'At 9 a.m., your morning briefing flags an unusual jump in spending. You trace it to two invoices that arrived early, then call the field team to check what changed.\n\nBy lunch, you have a revised forecast and two options for the next quarter. The afternoon is for talking through the tradeoffs with the people who own the budget.',
    keyChanges: ['Software prepares the first draft.', 'You check the assumptions and explain what the numbers mean.'],
};
const upskill: UpskillCoursesResult = {
    courses: [
        {
            title: 'Foundations: Data, Data, Everywhere', provider: 'Coursera', duration: '12 hours', level: 'Beginner',
            link: { href: 'https://www.coursera.org/learn/foundations-data', kind: 'course', label: 'Open course' },
        },
        { title: 'Data Visualization with Tableau', provider: 'Coursera', duration: '4 weeks', level: 'Intermediate' },
    ],
    whyTheseCourses: 'Practice checking the quality of a dataset, then use a chart to explain your findings to a decision maker.',
};
export const roadmap: RoadmapResult = {
    phases: [
        { title: 'Check the baseline', items: ['Reproduce a recent report by hand.', 'Compare it with an automated draft and record the differences.'] },
        { title: 'Build a review routine', items: ['Write down the exceptions that need a second look.', 'Test the checklist on a new dataset.'] },
        { title: 'Present a recommendation', items: ['Explain the strongest alternative and what would change your mind.'] },
    ],
    courses: upskill.courses,
    resources: [{ category: 'Practice', items: ['BLS public employment tables', 'Company annual reports'] }],
    successMetrics: ['Catch all discrepancies in a sample report.', 'Present a decision in under five minutes.'],
};
export const skills: ResumeAnalysisResult = {
    strengths: ['Financial modeling', 'Presenting a case to stakeholders'],
    gaps: ['SQL joins', 'Checking generated forecasts'],
    plan: 'Rebuild a monthly report in SQL. Compare it against the spreadsheet, then present the differences to a colleague.',
    feedback: 'Your strongest examples connect analysis to a decision. Add a case where checking a number changed what the team did.',
};

const core = StartupCoreSchema.parse({
    founderProfile: {
        summary: 'You know how small teams manage cash flow with spreadsheets.',
        coreSkills: ['Forecasting', 'Data visualization'], domains: ['Finance'], gaps: ['Sales'],
        unfairAdvantages: ['Direct access to local business owners'],
    },
    ideas: [
        ['Ledger Lens', 'Flag unusual expenses before the monthly close.'],
        ['Cash Calendar', 'Show when outstanding invoices could leave payroll short.'],
        ['Budget Brief', 'Turn budget variances into a one-page team update.'],
    ].map(([name, summary], i) => ({
        name, summary, customer: 'Independent retailers', problem: 'Manual checks take hours.',
        whyNow: 'Owners already export these records.', whyAI: 'Group similar transactions for review.',
        whyYou: 'You have built financial reports.', recommendation: i ? 'Test' : 'Pursue',
        difficultyScore: 4 + i, resumeFitScore: 9 - i, revenuePotentialScore: 8 - i,
    })),
    startHere: 'Ask three shop owners to walk you through their last monthly close.',
});
const plans = StartupPlansSchema.parse({
    topThree: core.ideas.map(({ name, summary }) => ({
        name, applicableSkills: ['Forecasting'], skillsNeeded: ['Prototyping'],
        mvpPlan: summary, firstCustomerPath: 'Interview a shop owner.', pricingModel: '$50 per month',
        pathTo10kMrr: '200 subscribers', pathToScale: 'Partner with bookkeepers.',
        risks: ['Data quality'], validation: 'Run a pilot with two stores.',
        validation48h: 'Collect a sample export.', mvp7day: 'Build a spreadsheet prototype.',
        launch30day: 'Run three pilots.', revenue90day: 'Convert two pilots into subscriptions.',
        techStack: ['Sheets', 'SQL'], firstCustomers: ['Local retailers'],
        outreachScript: 'Could I help with your next monthly close?', killCriteria: 'No repeat use after a month.',
    })),
});
export const ideas = mergeStartupResult(core, plans.topThree);

// Match the browser's gateway envelope. Only the task names are needed to
// attach example reasoning; scores on screen are the real published scores.
export async function respond(request: Request, path: string) {
    if (path.startsWith('/api/bls/')) {
        const data = [{ value: '4.1', periodName: 'Sample', year: '2026' }];
        return Response.json({ status: 'REQUEST_SUCCEEDED', Results: { series: [{ data }] } });
    }
    if (path !== '/api/claude/messages') return new Response(null, { status: 404 });
    if (request.method === 'GET') return Response.json({ serverKey: true, sharedAnswers: true });
    const { feature, input } = await request.json();
    if (feature === 'startup_core' || feature === 'startup_plans') {
        const text = JSON.stringify(feature === 'startup_core' ? core : plans);
        const event = { type: 'content_block_delta', delta: { type: 'text_delta', text } };
        return new Response(`data: ${JSON.stringify(event)}\n\n`, { headers: { 'Content-Type': 'text/event-stream' } });
    }
    const answers = new Map<string, unknown>([
        ['upskill', upskill], ['roadmap', roadmap], ['scenario', scenario], ['skills', skills],
    ]);
    const result = feature === 'analyze' ? {
        strategic_insight: 'Let software prepare the first pass. Your judgment matters most when the evidence conflicts or a decision affects the people you work with.',
        likely_replacements: ['Routine summaries', 'First drafts'],
        human_centric_traits: ['Judgment under uncertainty', 'Building trust'],
        tasks: input.tasks.map((task_text: string) => ({
            task_text, reasoning: 'Check the source and review exceptions before acting on an automated suggestion.',
        })),
    } : answers.get(feature);
    return result ? Response.json({ result, shared }) : new Response(null, { status: 403 });
}
