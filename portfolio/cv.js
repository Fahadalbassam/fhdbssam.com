// The CV as a page.
export const CV = {
  en: {
    name: 'Fahad Al-Bassam', place: 'Dammam, Saudi Arabia',
    summary: 'Computer Science senior who builds and runs backend systems: APIs, databases, access control and the servers they run on. Seeking a Summer 2027 co-op of 8 weeks or more in cloud, infrastructure, backend or technology consulting, including data management, in the Eastern Province or Riyadh.',
    sections: [
      { title: 'Education', items: [{ title: 'Imam Abdulrahman Bin Faisal University', note: 'B.S. Computer Science (ABET-accredited), expected June 2027', points: ['Relevant courses: Operating Systems, Communications and Networks, Database Concepts and Design, Computer Data Security and Privacy, Fundamentals of Cybersecurity, Software Engineering, Algorithm Analysis and Design.'] }] },
      { title: 'Projects', items: [
        { title: 'Selah, industry-sponsored capstone project', note: 'Next.js, PostgreSQL, FastAPI, Docker', points: ['A platform where a consulting firm and its clients follow each recommendation from owner to sign-off. Worked on infrastructure, interface, access rules, data-leak protection and the AI assistant.', 'Row-level security in PostgreSQL, checked again in the app, with two-factor sign-in and an audit log.', 'Retrieval (RAG) filtered by each user’s permissions, with sources cited. 38 of 39 test answers correct.'] },
        { title: 'Stockbot, market research and paper trading on my own Linux server', note: 'Python, SQLite, Docker, Ollama, LightGBM', points: ['40+ scheduled jobs collect prices and news (267,000 items), score them and report to Telegram.', 'A local Qwen model on a 4 GB GPU scores headlines, and hosted models decide within limits set in code.'] },
        { title: 'JNBK.sa, cloud-hosted marketplace', note: 'Next.js, MongoDB, Auth0, Socket.IO, Cloudflare', points: ['Auth0 sign-in with phone verification, role-based access, CSRF protection, rate limiting, encrypted fields and audit events, following OWASP guidance.', 'Production-grade delivery: GitLab CI/CD runs lint, type checks, tests and security checks, then deploys with Docker Compose to a cloud VM behind Cloudflare and Nginx.'] },
      ] },
      { title: 'Hackathons and competitions', items: [
        { title: 'agentX 2026 AI Hackathon, finalist', note: 'Logistics & Ports track. Infrastructure, synthetic data, testing and UI/UX', points: ['Parallel AI agents investigate failed, lost or late shipments over a Neo4j graph, with human review.', '500+ cases in minutes, on synthetic shipments modelled on TGA Q2 figures for failed and lost shipments.'] },
        { title: 'FARQ Hackathon 2026, finalist', note: 'UI/UX for a tool that builds university timetables in under 5 minutes instead of about 2 weeks by hand' },
      ] },
      { short: true, title: 'Technical skills', items: [
        { title: 'Languages', note: 'TypeScript, JavaScript, Python, Java, SQL, HTML/CSS' }, { title: 'Frameworks and libraries', note: 'Next.js, React, Node.js, Socket.IO, FastAPI' }, { title: 'Databases', note: 'PostgreSQL, MongoDB, SQLite, Neo4j' },
        { title: 'Infrastructure', note: 'Linux, Docker, Nginx, Cloudflare, GitLab CI/CD, GitHub Actions' }, { title: 'AI', note: 'AI agents, retrieval (RAG), Ollama, LightGBM, Claude, Codex, Cursor' }, { title: 'Security and testing', note: 'Row-level security, OWASP Top 10, authentication, Vitest, Playwright' },
      ] },
      { title: 'Activities', items: [{ points: ['Led university course project teams, and wrote study guides for classmates.'] }] },
      { short: true, title: 'Languages and certifications', items: [{ title: 'Languages', note: 'Arabic (native), English (professional working proficiency)' }, { title: 'Certifications', note: 'PCEP, Python Institute. Scrum Foundation, Certiprof. IELTS, C1' }] },
    ],
  },
  ar: {
    name: 'فهد البسام', place: 'الدمام، المملكة العربية السعودية',
    summary: 'طالب علوم حاسب في السنة الأخيرة، أبني الأنظمة الخلفية وأشغّلها: الواجهات البرمجية وقواعد البيانات والصلاحيات والخوادم التي تعمل عليها. أبحث عن تدريب تعاوني في صيف 2027 لمدة 8 أسابيع أو أكثر في الحوسبة السحابية أو البنية التحتية أو الأنظمة الخلفية أو الاستشارات التقنية، ومنها إدارة البيانات، في المنطقة الشرقية أو الرياض.',
    sections: [
      { title: 'التعليم', items: [{ title: 'جامعة الإمام عبدالرحمن بن فيصل', note: 'بكالوريوس علوم الحاسب (برنامج معتمد من ABET)، التخرج المتوقع يونيو 2027', points: ['من المقررات: نظم التشغيل، والشبكات، وقواعد البيانات، وأمن البيانات، والأمن السيبراني، وهندسة البرمجيات، والخوارزميات.'] }] },
      { title: 'المشاريع', items: [
        { title: 'صلة، مشروع تخرج برعاية شركة استشارات', note: 'Next.js وPostgreSQL وFastAPI وDocker', points: ['منصة تتابع فيها شركة الاستشارات وعملاؤها كل توصية من المسؤول حتى الاعتماد. عملت على البنية التحتية والواجهات وقواعد الصلاحيات ومنع تسرب البيانات والمساعد الذكي.', 'صلاحيات على مستوى الصفوف في PostgreSQL تُفحص أيضًا في التطبيق، مع تحقق بخطوتين وسجل تدقيق.', 'استرجاع (RAG) بحسب صلاحيات كل مستخدم مع ذكر المصادر، و38 إجابة صحيحة من 39 في الاختبار.'] },
        { title: 'Stockbot، أبحاث السوق وتداول افتراضي على خادم Linux خاص بي', note: 'Python وSQLite وDocker وOllama وLightGBM', points: ['أكثر من 40 مهمة مجدولة تجمع الأسعار والأخبار (267,000 خبر) وتقيّمها وترسل التقارير على Telegram.', 'نموذج Qwen محلي على بطاقة رسوميات بذاكرة 4 جيجابايت يقيّم العناوين، ونماذج مستضافة تقرر ضمن حدود في الكود.'] },
        { title: 'JNBK.sa، سوق إلكتروني مستضاف على السحابة', note: 'Next.js وMongoDB وAuth0 وSocket.IO وCloudflare', points: ['دخول عبر Auth0 مع التحقق من الجوال، وصلاحيات بحسب الدور، وحماية من CSRF، وحقول مشفّرة، وسجل للأحداث، وفق OWASP.', 'نشر بمستوى احترافي: يشغّل GitLab CI/CD فحص الكود والأنواع والاختبارات وفحوص الأمان، ثم ينشر عبر Docker Compose على خادم سحابي خلف Cloudflare وNginx.'] },
      ] },
      { title: 'الهاكاثونات والمنافسات', items: [
        { title: 'هاكاثون agentX 2026 للذكاء الاصطناعي، متأهل للنهائي', note: 'مسار الخدمات اللوجستية والموانئ. البنية التحتية والبيانات الاصطناعية والاختبار وتصميم الواجهة', points: ['وكلاء ذكاء اصطناعي يحققون بالتوازي في الشحنات المتعثرة أو المفقودة عبر قاعدة Neo4j، مع مراجعة بشرية.', 'أكثر من 500 حالة خلال دقائق، على شحنات اصطناعية مبنية على أرقام هيئة النقل للربع الثاني.'] },
        { title: 'هاكاثون فرق 2026، متأهل للنهائي', note: 'تصميم الواجهة لأداة تبني الجداول الجامعية في أقل من 5 دقائق بدلًا من أسبوعين تقريبًا من العمل اليدوي' },
      ] },
      { short: true, title: 'المهارات التقنية', items: [
        { title: 'اللغات', note: 'TypeScript وJavaScript وPython وJava وSQL وHTML/CSS' }, { title: 'الأطر والمكتبات', note: 'Next.js وReact وNode.js وSocket.IO وFastAPI' }, { title: 'قواعد البيانات', note: 'PostgreSQL وMongoDB وSQLite وNeo4j' },
        { title: 'البنية التحتية', note: 'Linux وDocker وNginx وCloudflare وGitLab CI/CD وGitHub Actions' }, { title: 'الذكاء الاصطناعي', note: 'وكلاء الذكاء الاصطناعي، والاسترجاع (RAG)، وOllama وLightGBM وClaude وCodex وCursor' }, { title: 'الأمان والاختبار', note: 'صلاحيات على مستوى الصفوف، وOWASP Top 10، والمصادقة، وVitest وPlaywright' },
      ] },
      { title: 'الأنشطة', items: [{ points: ['قيادة فرق في مشاريع المقررات الجامعية، وإعداد ملخصات دراسية للزملاء.'] }] },
      { short: true, title: 'اللغات والشهادات', items: [{ title: 'اللغات', note: 'العربية (اللغة الأم)، الإنجليزية (إجادة مهنية)' }, { title: 'الشهادات', note: 'PCEP من Python Institute، وأساسيات سكرم من Certiprof، وآيلتس بمستوى C1' }] },
    ],
  },
}
