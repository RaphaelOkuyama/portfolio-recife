// Every word the visitor can read about the work, as t(Portuguese, English). The 3D world and "ver tudo" follow.
import { t } from './lang.js'

const github = 'https://github.com/RaphaelOkuyama'
const code = t('Ver código', 'See the code')

// flow draws how each project works: one row per step, and boxes in a row work side by side.
export const projects = [
  {
    id: 'imacardios', name: 'IMACARDIOS', tag: t('Telecardiologia B2B, em produção', 'B2B telecardiology, in production'),
    problem: t('Clínicas enviam exames e cardiologistas laudam e assinam à distância. São dados de saúde, protegidos pela LGPD.',
      'Clinics send in exams, and cardiologists report and sign them remotely. This is health data, protected by the LGPD, Brazil’s data protection law.'),
    part: t('Em dupla, o front-end em Next.js e a API em NestJS, Prisma e PostgreSQL. Isolei os dados de cada clínica, separei CPF e diagnóstico do banco principal e documentei a API em Swagger.',
      'In a team of two, the front end in Next.js and the API in NestJS, Prisma and PostgreSQL. I isolated each clinic’s data, moved taxpayer IDs and diagnoses out of the main database and documented the API in Swagger.'),
    decision: t('O próprio PostgreSQL barra o acesso entre clínicas, com Row-Level Security, e o 2FA é obrigatório para médicos e administradores.',
      'PostgreSQL itself blocks access between clinics, with Row-Level Security, and 2FA is mandatory for doctors and administrators.'),
    results: [['53', t('clínicas atendidas', 'clinics served')], [t('5.000+', '5,000+'), t('laudos assinados por mês', 'reports signed per month')], ['870+', t('testes automatizados', 'automated tests')]],
    stack: ['Next.js', 'NestJS', 'Prisma', 'PostgreSQL', 'Jest', 'GitHub Actions'],
    flow: [
      [[t('Telas em Next.js', 'Screens in Next.js'), t('clínicas enviam exames, cardiologistas laudam', 'clinics send exams, cardiologists report')]],
      [[t('API em NestJS', 'API in NestJS'), t('regras, 2FA e acesso ao banco com Prisma', 'rules, 2FA and database access with Prisma')]],
      [['PostgreSQL', t('cada clínica só lê as próprias linhas', 'each clinic reads only its own rows')], [t('Dados pessoais à parte', 'Personal data kept apart'), t('CPF e diagnóstico fora do banco principal', 'taxpayer ID and diagnosis outside the main database')]],
    ],
    demo: '/work/imacardios.mp4',
    image: ['/work/imacardios.webp', 2160, 1350, t('Lista de exames da IMACARDIOS, do eletrocardiograma à espirometria, cada um com o seu traçado.', 'List of exams at IMACARDIOS, from electrocardiogram to spirometry, each with its own trace.')],
    links: [[t('Abrir a IMACARDIOS', 'Open IMACARDIOS'), 'https://app.imacardios.com']],
  },
  {
    id: 'dungeon', name: 'Dungeon.exe', tag: t('Jogo de navegador, projeto individual', 'Browser game, solo project'),
    problem: t('Ensinar programação jogando: o herói só luta, coleta e explora se o código do jogador rodar.',
      'Teach programming through play: the hero only fights, collects and explores if the player’s code runs.'),
    part: t('O jogo inteiro, do motor determinístico à interface em React e Phaser.', 'The whole game, from the deterministic engine to the interface in React and Phaser.'),
    decision: t('Interpretadores próprios em TypeScript, sem eval e sem servidor. Python, JavaScript, Java, C#, Go, C, C++ e Rust rodam dentro do navegador.',
      'My own interpreters in TypeScript, with no eval and no server. Python, JavaScript, Java, C#, Go, C, C++ and Rust run inside the browser.'),
    results: [['8', t('linguagens interpretadas', 'languages interpreted')], [t('1.100+', '1,100+'), t('testes automatizados', 'automated tests')]],
    stack: ['TypeScript', 'React', 'Phaser', 'Vitest', 'Playwright'],
    flow: [
      [['Editor', t('o jogador escreve em uma de 8 linguagens', 'the player writes in one of 8 languages')]],
      [[t('Interpretador próprio', 'Custom interpreter'), t('lê e executa o código, sem eval', 'reads and runs the code, with no eval')], [t('Motor do jogo', 'Game engine'), t('avança em passos fixos, sempre com o mesmo resultado', 'moves in fixed steps, always with the same outcome')]],
      [[t('Tela em React e Phaser', 'Screen in React and Phaser'), t('desenha cada novo estado', 'draws each new state')], [t('Jogo salvo', 'Saved game'), t('fica no próprio navegador', 'stays in the browser itself')]],
    ],
    demo: '/work/dungeon.mp4',
    image: ['/work/dungeon-exe.webp', 1440, 860, t('Dungeon.exe: um guerreiro em pixel art luta enquanto o editor mostra o código Python que o comanda.', 'Dungeon.exe: a pixel art warrior fights while the editor shows the Python code that commands it.')],
    links: [[t('Jogar no navegador', 'Play in the browser'), 'https://dungeon-exe.vercel.app'], [code, `${github}/dungeon-exe`]],
  },
  {
    id: 'predictiq', name: 'PredictIQ', tag: t('TCC em trio, Facens 2026', 'Capstone in a team of three, Facens 2026'),
    problem: t('Detectar falhas nos compressores de ar de trens do metrô do Porto, em tempo real, com dados reais de sensores.',
      'Detect faults in the air compressors of Porto metro trains, in real time, with real sensor data.'),
    part: t('Front-end, API, treino dos modelos ONNX e o assistente de manutenção com RAG via MCP e LLM local.',
      'Front end, API, training of the ONNX models and the maintenance assistant with RAG over MCP and a local LLM.'),
    decision: t('Com divisão aleatória, o modelo marca 0,99 de PR-AUC. Testado só em dados posteriores ao treino, 0,44. Publicamos o segundo.',
      'With a random split, the model scores 0.99 PR-AUC. Tested only on data from after training, 0.44. We published the second one.'),
    results: [[t('30 a 40 min', '30 to 40 min'), t('antes do alarme do próprio trem, num vazamento de ar que os modelos nunca tinham visto', 'ahead of the train’s own alarm, on an air leak the models had never seen')]],
    stack: ['Python', 'FastAPI', 'ONNX', 'MCP', 'Next.js', 'PostgreSQL', 'Docker'],
    flow: [
      [[t('Sensores do compressor', 'Compressor sensors'), t('simulador, MQTT ou OPC UA', 'simulator, MQTT or OPC UA')]],
      [[t('API em FastAPI', 'API in FastAPI'), t('modelos ONNX calculam o risco a cada leitura', 'ONNX models work out the risk at each reading')], ['PostgreSQL', t('guarda o histórico', 'keeps the history')]],
      [[t('Painel em Next.js', 'Dashboard in Next.js'), t('risco e sensores ao vivo', 'live risk and sensors')], [t('Alertas', 'Alerts'), t('Telegram e e-mail', 'Telegram and email')], [t('Assistente', 'Assistant'), t('busca nos manuais via MCP, responde com LLM local', 'searches the manuals over MCP, answers with a local LLM')]],
    ],
    demo: '/work/predictiq.mp4',
    image: ['/work/predictiq.webp', 1920, 1200, t('Painel do PredictIQ com falha crítica detectada no compressor do trem 042.', 'PredictIQ dashboard with a critical fault detected in the compressor of train 042.')],
    links: [[t('Ver demonstração (3 min)', 'Watch the demo (3 min)'), `${github}/projeto-tcc#-demonstração-em-vídeo`], [code, `${github}/projeto-tcc`]],
  },
  {
    id: 'aether', name: 'AETHER', tag: t('Site 3D de uma agência espacial fictícia', '3D site for a fictional space agency'),
    problem: t('Contar uma agência inteira em uma única viagem, do Sol a Netuno, guiada pela rolagem.', 'Tell the story of a whole agency in a single trip, from the Sun to Neptune, driven by scrolling.'),
    part: t('O site inteiro. Crateras, nuvens, tempestades e anéis são calculados em shaders.', 'The whole site. Craters, clouds, storms and rings are computed in shaders.'),
    decision: t('Uma só cena e uma só câmera. Sem WebGL, ou com quadros lentos, a página troca para imagens estáticas das mesmas cenas.',
      'A single scene and a single camera. Without WebGL, or with slow frames, the page switches to still images of the same scenes.'),
    results: [],
    stack: ['React', 'TypeScript', 'Three.js', 'GLSL', 'Vite'],
    flow: [
      [[t('Rolagem da página', 'Page scroll'), t('vira uma posição na rota do Sol a Netuno', 'becomes a position on the route from the Sun to Neptune')]],
      [[t('Uma cena em Three.js', 'One Three.js scene'), t('uma câmera só percorre a rota', 'a single camera travels the route')], [t('Shaders em GLSL', 'GLSL shaders'), t('calculam a superfície dos planetas', 'compute the surface of the planets')]],
      [[t('Página em React', 'Page in React'), t('os textos de cada parada', 'the text of each stop')], [t('Imagens estáticas', 'Still images'), t('entram sem WebGL ou com quadros lentos', 'step in without WebGL or with slow frames')]],
    ],
    demo: '/work/aether.mp4',
    image: ['/work/aether.webp', 1440, 900, t('AETHER: Saturno e seus anéis na frente do próprio nome em letras gigantes.', 'AETHER: Saturn and its rings in front of the name in giant letters.')],
    links: [[t('Fazer a viagem', 'Take the trip'), 'https://aether-space-agency.vercel.app'], [code, `${github}/aether-space-agency`]],
  },
  {
    id: 'apartamento', name: t('Apartamento 3D', '3D Apartment'), tag: t('Passeio por um apartamento de 30 m²', 'Walk through a 30 m² apartment'),
    problem: t('Transformar a planta em PDF em um passeio pelos cômodos mobiliados.', 'Turn a floor plan in PDF into a walk through the furnished rooms.'),
    part: t('Paredes tiradas das coordenadas do PDF, móveis escritos em código e a câmera conduzida pela rolagem.', 'Walls taken from the PDF coordinates, furniture written in code and a camera led by scrolling.'),
    decision: t('A luz é calculada antes, no Blender, em oito versões: quatro horas do dia, com e sem móveis.', 'The light is computed beforehand, in Blender, in eight versions: four times of day, with and without furniture.'),
    results: [],
    stack: ['Three.js', 'GSAP', 'Blender', 'JavaScript'],
    flow: [
      [[t('Planta em PDF', 'Floor plan in PDF'), t('dá as medidas de paredes, portas e janelas', 'gives the size of walls, doors and windows')]],
      [[t('Código em Three.js', 'Code in Three.js'), t('levanta as paredes e monta os móveis', 'raises the walls and builds the furniture')]],
      [['Blender', t('calcula a luz da cena em 8 versões', 'computes the light of the scene in 8 versions')]],
      [[t('Página com GSAP', 'Page with GSAP'), t('mistura as luzes e leva a câmera pela rolagem', 'blends the lights and moves the camera by scroll')]],
    ],
    demo: '/work/apartamento.mp4',
    image: ['/work/apartamento-3d.jpg', 1280, 720, t('Sala do apartamento em 3D, com sofá curvo e mesa posta.', 'Living room of the apartment in 3D, with a curved sofa and a set table.')],
    links: [[t('Abrir o passeio', 'Open the walk'), 'https://apartamento-3d-khaki.vercel.app'], [code, `${github}/apartamento-3d`]],
  },
]

export const about = [
  { id: 'agora', title: t('O que faço hoje', 'What I do today'), text: t('Sou desenvolvedor full-stack. Em dupla, levei a IMACARDIOS à produção, do front-end à API. Em dezembro de 2026 concluí Engenharia de Computação na Facens.',
    'I am a full-stack developer. In a team of two, I took IMACARDIOS to production, from the front end to the API. In December 2026 I completed a degree in Computer Engineering at Facens.') },
  { id: 'antes', title: t('De onde vim', 'Where I come from'), text: t('Na Prefeitura de Mairinque, automatizei contratos com Python e cortei cerca de 70% do tempo. Os chamados de suporte caíram de mais de 60 para menos de 10 por mês. Antes, mantive mais de 40 caixas de supermercado funcionando por quase 3 anos.',
    'At Mairinque City Hall, I automated contracts with Python and cut the time by about 70%. Support tickets fell from more than 60 to fewer than 10 a month. Before that, I kept more than 40 supermarket checkouts running for almost 3 years.') },
  { id: 'fora', title: t('Fora do código', 'Away from code'), text: t('Anime, jogos online e futebol. Falo português e inglês intermediário (B1).', 'Anime, online games and football. I speak Portuguese and intermediate English (B1).') },
  { id: 'busca', title: t('O que procuro', 'What I am looking for'), text: t('Um time em que eu construa produtos de ponta a ponta, do modelo de dados à tela que alguém usa. Vaga CLT, PJ ou projeto freelance: presencial ou híbrido em São Paulo, ou remoto.',
    'A team where I can build products end to end, from the data model to the screen someone uses. Full-time, contract or freelance: on-site or hybrid in São Paulo, Brazil, or remote.') },
]

export const skills = [
  [t('Linguagens', 'Languages'), 'TypeScript, JavaScript, Python, SQL, HTML5, CSS3'],
  ['Front-end', 'React, Next.js, Tailwind CSS, shadcn/ui, Vite, Framer Motion, Three.js'],
  ['Back-end', `Node.js, NestJS, Express, Fastify, FastAPI, ${t('APIs REST', 'REST APIs')}, WebSocket, Swagger/OpenAPI, Zod`],
  [t('Banco de dados', 'Databases'), 'PostgreSQL, MySQL, MongoDB, Redis, Prisma'],
  [t('Testes e DevOps', 'Testing and DevOps'), 'Jest, Vitest, Playwright, Supertest, pytest, Docker, Git, GitHub Actions, Vercel'],
  [t('Segurança', 'Security'), 'JWT, OAuth, RBAC, 2FA, Argon2, Row-Level Security, multi-tenancy, LGPD'],
  [t('Dados, IA e integrações', 'Data, AI and integrations'), 'RAG, LLM, machine learning, Pandas, Power BI, Excel, Gemini API, Stripe'],
]

// Small discoveries hidden in the ruins.
export const finds = [
  { id: 'cadeado', title: t('Cadeado do cofre', 'Vault padlock'), project: 'IMACARDIOS', text: t('Row-Level Security põe a tranca dentro do PostgreSQL. Mesmo que a API erre, uma clínica não lê os exames da outra.',
    'Row-Level Security puts the lock inside PostgreSQL. Even if the API slips, one clinic cannot read another’s exams.') },
  { id: 'bussola', title: t('Bússola estelar', 'Star compass'), project: 'AETHER', text: t('Crateras, nuvens e anéis não são fotos. São contas em GLSL, refeitas a cada quadro pela placa de vídeo.',
    'Craters, clouds and rings are not photos. They are GLSL maths, redone on every frame by the graphics card.') },
  { id: 'engrenagem', title: t('Engrenagem teimosa', 'Stubborn gear'), project: 'PredictIQ', text: t('Teste em dados do futuro, nunca misturados ao treino. A nota cai de 0,99 para 0,44, e é essa que vale.',
    'Test on data from the future, never mixed with training. The score drops from 0.99 to 0.44, and that is the one that counts.') },
  { id: 'pergaminho', title: t('Pergaminho de feitiços', 'Scroll of spells'), project: 'Dungeon.exe', text: t('Oito linguagens rodam no navegador com interpretadores próprios. Sem eval, o código do jogador não sai da masmorra.',
    'Eight languages run in the browser with custom interpreters. With no eval, the player’s code never leaves the dungeon.') },
  { id: 'vitral', title: t('Pedra de luz', 'Stone of light'), project: t('Apartamento 3D', '3D Apartment'), text: t('A luz do sol foi calculada antes, no Blender, em oito versões. O navegador só mistura as imagens prontas.',
    'The sunlight was computed beforehand, in Blender, in eight versions. The browser only blends the finished images.') },
]

export const contacts = [
  { id: 'email', name: t('E-mail', 'Email'), text: 'raphaelokuyama123@gmail.com', url: 'mailto:raphaelokuyama123@gmail.com' },
  { id: 'github', name: 'GitHub', text: 'github.com/RaphaelOkuyama', url: github },
  { id: 'linkedin', name: 'LinkedIn', text: 'linkedin.com/in/raphael-okuyama', url: 'https://www.linkedin.com/in/raphael-okuyama/' },
]
export const resume = [t('Baixar currículo (PDF)', 'Download résumé (PDF)'), t('/curriculo.pdf', '/resume.pdf')]

export const secret = {
  title: t('Montanha profunda', 'Deep mountain'),
  text: [
    t('Okuyama, em japonês, quer dizer “montanha profunda”. Por isso meu nome está aqui embaixo.', 'Okuyama means “deep mountain” in Japanese. That is why my name is down here.'),
    t('Comecei como padeiro e operador de caixa de supermercado. Cerca de um ano depois, fui promovido à TI. Hoje desenvolvo a plataforma médica que 53 clínicas usam.',
      'I started as a supermarket baker and cashier. About a year later, I was promoted to IT. Today I build the medical platform that 53 clinics use.'),
    t('Quem acha as três chaves manda na hora do mar. Experimente:', 'Whoever finds the three keys rules the hour of the sea. Try it:'),
  ],
}
