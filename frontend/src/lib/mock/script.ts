// Realistic 2-person meeting script for mock transcript
export interface ScriptLine {
  speaker: string;
  text: string;
  delayMs: number; // delay before this line starts
}

export const MOCK_SCRIPT: ScriptLine[] = [
  { speaker: 'You', text: 'Hey, thanks for jumping on. I wanted to go over the Q4 roadmap before we finalize it.', delayMs: 800 },
  { speaker: 'Remote', text: 'Sure, I had a few comments on the timeline. Want me to start there?', delayMs: 1200 },
  { speaker: 'You', text: 'Go for it.', delayMs: 600 },
  { speaker: 'Remote', text: 'So for the new onboarding flow, two weeks feels tight. The design team just finished user research and the insights suggest we need to rethink the first-run experience.', delayMs: 2000 },
  { speaker: 'You', text: 'What did the research show?', delayMs: 900 },
  { speaker: 'Remote', text: 'Main finding was that users get overwhelmed in the first three minutes. They see too many options before they understand the core value. We need a guided walkthrough instead.', delayMs: 2200 },
  { speaker: 'You', text: 'That makes sense. What if we push onboarding to three weeks and cut the settings page redesign to compensate?', delayMs: 1500 },
  { speaker: 'Remote', text: 'Settings page is low-impact anyway, we only saw a 2% support ticket reduction from the prototype. I am fine deprioritizing it.', delayMs: 1800 },
  { speaker: 'You', text: 'Good. I will update the sprint plan. Second thing: the API rate limiting. Where are we on that?', delayMs: 1200 },
  { speaker: 'Remote', text: 'Backend team has the token bucket implementation ready. They need a decision on the tier limits though. Free tier at 100 requests per minute, pro at 1000?', delayMs: 2000 },
  { speaker: 'You', text: 'That seems reasonable. Let me check with the sales team on the pro limit. They might want headroom for enterprise clients.', delayMs: 1500 },
  { speaker: 'Remote', text: 'Makes sense. Can you get back to me by Thursday? We need to freeze the config before the deploy window on Friday.', delayMs: 1400 },
  { speaker: 'You', text: 'Thursday works. I will send a summary in Slack after this call with the action items.', delayMs: 1000 },
  { speaker: 'Remote', text: 'Perfect. One more thing — the analytics dashboard. Sara mentioned she wants a cohort view for retention metrics.', delayMs: 1600 },
  { speaker: 'You', text: 'We talked about that last week. I think we can ship an MVP with weekly cohorts first, then add daily granularity in the next sprint.', delayMs: 1800 },
  { speaker: 'Remote', text: 'Agreed. Weekly is enough for the board presentation. I will tell Sara we are targeting mid-December for the full version.', delayMs: 1500 },
  { speaker: 'You', text: 'Sounds good. So to recap: onboarding gets three weeks, settings page is deprioritized, rate limits need sales input by Thursday, and analytics ships weekly cohorts first.', delayMs: 2200 },
  { speaker: 'Remote', text: 'That is a good summary. I think we are aligned. Anything else?', delayMs: 1000 },
  { speaker: 'You', text: 'One quick thing. Can you review the migration guide for the v2 API? It is in the docs repo, pull request 847.', delayMs: 1200 },
  { speaker: 'Remote', text: 'I will take a look this afternoon. Want me to tag you on any comments?', delayMs: 900 },
  { speaker: 'You', text: 'Please do. Alright, I think we are good. Thanks for the productive call.', delayMs: 800 },
  { speaker: 'Remote', text: 'Thanks, talk soon.', delayMs: 600 },
];

export const MOCK_NOTES = {
  title: 'Q4 Roadmap Sync',
  summary:
    'Reviewed Q4 roadmap priorities. Agreed to extend the onboarding redesign timeline to three weeks based on user research findings that the first-run experience overwhelms new users. The settings page redesign was deprioritized due to low impact. Discussed API rate limiting tiers and analytics dashboard cohort view requirements.',
  decisions: [
    'Extend onboarding redesign from 2 weeks to 3 weeks to incorporate guided walkthrough',
    'Deprioritize settings page redesign due to low impact (only 2% support ticket reduction)',
    'Free tier API rate limit set to 100 requests/minute, pro tier to 1000 pending sales input',
    'Analytics dashboard will ship with weekly cohorts first, daily granularity in next sprint',
  ],
  actionItems: [
    {
      id: 'ai-1',
      text: 'Update sprint plan to reflect 3-week onboarding timeline',
      owner: 'You',
      due: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
      done: false,
    },
    {
      id: 'ai-2',
      text: 'Check with sales team on pro tier rate limit and enterprise headroom',
      owner: 'You',
      due: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
      done: false,
    },
    {
      id: 'ai-3',
      text: 'Send summary and action items in Slack',
      owner: 'You',
      due: new Date().toISOString().slice(0, 10),
      done: false,
    },
    {
      id: 'ai-4',
      text: 'Inform Sara about mid-December target for full analytics dashboard',
      owner: 'Remote',
      due: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
      done: false,
    },
    {
      id: 'ai-5',
      text: 'Review v2 API migration guide (PR #847)',
      owner: 'Remote',
      due: new Date().toISOString().slice(0, 10),
      done: false,
    },
  ],
};
