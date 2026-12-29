# Portfólio subaquático: direção e plano

## Conceito
Prancha de naturalista viva: guache que se move, luz em 3 tons, grão de papel, silhuetas grandes.
O visitante começa como grama-brasileiro e pode trocar de personagem. O nome é sempre Aka, e todos nadam igual. Só o filhote de tubarão morde.

## Paleta
| Uso | Sombra | Cor | Luz |
|---|---|---|---|
| Peixe, frente (roxo) | `#4A1C74` | `#8E3FA8` | `#C07AD6` |
| Peixe, trás (amarelo) | `#DB8412` | `#FFC21A` | `#FFE873` |
| Anêmona (rosa-claro) | `#C9627F` | `#F59BB0` | `#FFD3DA` |
| Coral | `#A93240` | `#F2603F` | `#FF9A73` |
| Areia (esfriada na etapa 2) | `#A08C82` | `#DCC9AC` | `#F3EAD3` |
| Esponja | `#E0805F` | `#FFC3A1` | `#FFE6D3` |
| Leque-do-mar | `#4F1838` | `#93304F` | `#CF5C6B` |
| Alga, musgo | `#1F5648` | `#3F8F62` | `#8CC67E` |
| Coral-mesa | `#136478` | `#2FA9B0` | `#8FE0CF` |
| Rocha | `#1F3F5C` | `#3E6E7C` | `#7FB5A0` |
| Alface-do-mar | `#4C8A3C` | `#97CC5E` | `#DDF3A2` |
| Alga vermelha | `#6E1733` | `#C8324A` | `#F77E6E` |
| Púrpura: manto do Poseidon, coral-cogumelo | `#1E0B33` | `#6A2470` | `#C98AC4` |
| Malva: véu do axolote, coral-tocha | `#4B2B66` | `#A56CB4` | `#EBC4E4` |
| Menta: pontas do coral-tocha | `#2FA57C` | `#7DF0BF` | `#EFFFF6` |

Água: rasa `#3FB8A6`, média `#12707A`, funda `#0B2A45`. Plâncton, trilha e rastro: `#B9F5D0`.
O roxo do peixe é reservado ao personagem do visitante. O amarelo vivo também aparece no coral-sol e no coral-cálice, que são dessa cor na natureza. Todas as cores ficam em `PALETTE` (`src/gouache.js`).

Tipografia: Bagel Fat One (títulos e nome), Atkinson Hyperlegible (textos).

## Etapas
Cada etapa é testada no navegador, mostrada rodando e só avança com aprovação.

1. **Peixe, câmera e física.** Sombreamento em 3 tons já no peixe. Água, areia e pedras são provisórias.
2. **Cenário e iluminação.** Corais, algas e anêmonas reativas; raios de sol, cáusticas, bolhas e plâncton;
   mergulho de entrada a partir da superfície (substitui o loader); rastro de luz do peixe;
   dia e noite pela hora do visitante; correnteza até o local do navio; volume da gruta escura.
3. **Animais.** Tartaruga-guia, cardume, polvo, arraia, baleia e águas-vivas que empurram sem punir.
4. **Conteúdo.** Navio com cabines, gruta com o projeto mais difícil, nome no fundo, baús de contato, garrafas,
   3 chaves e baú secreto, painéis HTML, mapa, trilha de bolhas, som com mudo, página "ver tudo"
   (inclui o projeto da gruta).
5. **Celular e performance.** Joystick, botões, níveis de qualidade.

6. **Recife mais vivo.** Algas vermelhas, alface-do-mar, coral-repolho, gorgônias, vermes-pluma que se encolhem,
   pólipos, estrelas, ouriços e peixinhos moradores; nome apoiado sobre a areia; navio com cordame, segundo mastro,
   leme, canhões, âncora, carga e corais; salto fora da água ao subir rápido.

7. **Mar vivo.** O peixe se chama Aka. Cardumes acompanham o visitante sem tapar a vista; curiosos examinam corais;
   caranguejos e camarões; cardume gigante no horizonte; tartaruga viajante com marcas e histórias; águas-vivas que
   iluminam o caminho; organismos que acendem por perto; ondulação única para plantas, partículas e animais; areia
   levantada; bolhas das rochas e da gruta; raios conforme hora e profundidade; tempestade rara; 5 tesouros nas ruínas.

Etapas 1 a 7 construídas. `?tempestade` no endereço chama a tempestade na hora. `?hora=21.5` no endereço mostra outra hora do dia; `?qualidade=0` (o mais bonito) a `6` (o mais leve) fixa um nível.

"Reduzir movimento" é respeitado desde a etapa 1. No mergulho de entrada, vira um corte suave.

## Modelos 3D
Peixe e todos os animais são gerados em código. Nenhum modelo foi baixado.

## Conteúdo
Todo o texto fica em `src/content.js`; as imagens, em `public/work/`, vieram dos repositórios públicos do Raphael.

| Lugar | Conteúdo |
|---|---|
| Navio, 3 cabines | IMACARDIOS, AETHER, Apartamento 3D |
| Toca do polvo | Dungeon.exe |
| Fundo da gruta | PredictIQ (TCC) |
| 4 garrafas | Sobre mim |
| 3 baús na frente do nome | E-mail, GitHub, LinkedIn |
| 5 tesouros: convés (2), areia em volta do navio (2), proa quebrada | Uma curiosidade técnica de cada projeto |
| Baú secreto | Descrito em `SEGREDOS.md` |

`SEGREDOS.md` diz onde estão as chaves, o baú e o resto que o visitante deve achar sozinho. O arquivo fica só na máquina do autor (`.gitignore`), porque este repositório é público.

## Qualidade automática
São sete níveis (`LEVELS` em `src/quality.js`): 0 e 1 para placas fortes, 2 com a tela inteira, 3 a 6 cada vez mais leves. Mudam os pontos
pintados, o alcance das plantas, as partículas, a grama, os peixes e o relevo fino do chão, que vai até o 4. As cores, o traço, a rede de
luz, os feixes, o halo e as sombras do recife existem em todos.

- O computador começa no 2. Celulares e máquinas com até 4 núcleos ou 4 GB começam no 4, e o celular não passa dele, para poupar a bateria.
- A escolha acontece ainda na primeira tela: junto de cada quadro, o site pinta a entrada do recife onde ninguém vê e mede quanto custou (`scouting` em `src/main.js`). Na água ele continua atento.
- O tempo vem da própria placa (`createWatch`), onde o navegador conta: Chrome e Edge. No Firefox e no Safari vale o tempo entre um quadro e outro, e o acerto termina na água.
- De um nível pesado demais ele vai direto para um que a placa aguente, e sobe enquanto o próximo prometer 60 quadros por segundo. Nível que falhou depois de uma subida não é tentado de novo.
- Os níveis 0 e 1 só ficam se o quadro couber em 12 ms, e nem são tentados onde o navegador não dá texturas de ponto flutuante.

## Técnicas gráficas
| Técnica | Situação |
|---|---|
| Displacement mapping | Já havia no relevo grande. Adicionada: perto da câmera uma textura de relevo ergue o chão ponto a ponto, e as ondas largas da superfície sobem de verdade |
| Texture splatting | Adicionada: areia, pedrinhas, grama e rocha se misturam pela altura de cada uma |
| Procedural foliage | Já havia no plantio dos corais. Adicionada: grama semeada pela própria placa de vídeo |
| Geometry instancing | Já havia: cada espécie de coral e cada cardume é um desenho só. A grama também |
| Alpha masking | Já havia: corais em leque |
| Texturas procedurais | Já havia: todos os materiais |
| Sistema de partículas | Já havia: plâncton, bolhas, rastro. Adicionado: o plâncton desvia do Aka |
| Luz volumétrica | Adicionada: feixes calculados dentro da água, que o recife corta. Nos níveis 0 e 1 são duas vezes mais finos, e os bichos também os cortam |
| Cáusticas | Já havia uma teia de luz desenhada. Agora ela é calculada: as ondas dobram a luz do sol, que se junta em fios e termina onde começa uma sombra |
| Depth fog | Já havia névoa por distância. Adicionada: a água tira primeiro o vermelho, e é mais turva no fundo |
| Sombras suaves | Adicionada: sombra do recife, do navio e do nome, calculada uma vez ao abrir. Nos níveis 0 e 1, também a de quem nada, a cada quadro |
| Oclusão de ambiente | Adicionada: escurecimento no pé dos objetos, calculado uma vez ao abrir. Nos níveis 0 e 1, também entre tudo o que está perto, a cada quadro |
| Emissive + bloom | Adicionada: halo em lanternas, plâncton, gruta, nome e chaves |
| Bioluminescência | Já havia brilho à noite. Adicionada: o que o Aka mexe acende, no plâncton, na areia e nas ondas |
| Reflexo planar | Fora: desenharia a cena duas vezes, e de baixo d'água a superfície quase não é vista |
| Flow map | Fora: a correnteza já é desenhada por pinceladas que seguem a curva |

## Publicação

- Abertura com nome, cargo e "Ver projetos", para quem tem pressa.
- Versão em inglês em `/en/`. Todo texto fica lado a lado no código, `t('português', 'inglês')`, e o `lang` da página escolhe.
- Prévia do link em `public/previa.jpg` e `public/preview.jpg`, feitas com a própria cena. Ao trocar a foto, aumente o número de `?v=` nas quatro páginas: WhatsApp e LinkedIn guardam a antiga pelo endereço.
- Currículos em `public/curriculo.pdf` e `public/resume.pdf`. Para trocar, basta substituir os arquivos.
- Visitas contadas pelo Vercel Web Analytics, sem cookies. Cada painel conta como uma página, por exemplo `/projeto/dungeon`.
- O endereço do site está escrito em `index.html`, `en/index.html`, `projetos/index.html`, `en/projects/index.html`, `public/robots.txt`, `public/sitemap.xml`, `src/photo.js` e `README.md`. Se mudar, troque nos oito.

## Mar e paisagem, segunda demão

- Ruído lido de uma textura pequena, em vez de calculado várias vezes por pixel. Foi o que pagou o resto.
- Superfície com três trens de ondas, faces iluminadas, espuma nas cristas e o sol quebrado em lascas. Por baixo, uma janela redonda de céu.
- Nuvens em duas camadas, recifes ao longe em recorte, luz que clareia a água na direção do sol e um traço de luz no contorno de rochas, plantas e animais.
- Medido em 1920×945, qualidade máxima, por quadro (antes e depois): abertura 1,8 e 1,6 ms; recife 4,3 e 2,7 ms; navio 2,9 e 2,1 ms; nome 1,8 e 1,4 ms.

## Habilidades, atalhos e passeio mais longo

- "Ver tudo" ganhou atalhos no topo (Projetos, Habilidades, Sobre mim, Contatos e currículo) e a seção Habilidades, tirada do currículo.
- O topo de "Ver projetos" sem 3D é uma foto do recife com o nome por cima, a cidade e o jeito de trabalhar. A foto (`public/work/recife.webp` e `recife-1280.webp`) foi feita com a própria cena. Ao refazer, esconda antes o que o visitante deve achar sozinho.
- No recife, as habilidades ficam numa garrafa a oeste, no caminho da gruta.
- O passeio da tartaruga foi de 190 para 304 unidades e de 5 para 10 falas: três arcos, a correnteza, as garrafas e a volta por trás do navio.
- Final do passeio (`part` em `src/main.js`): depois que o visitante lê os 13 lugares do mapa e fecha o painel, os dois cardumes fazem uma roda em volta dele, os golfinhos vêm e a baleia atravessa a cena. A roda se forma em água livre, acima de tudo que é sólido por perto (`clearing` em `src/passage.js`), e o mar ergue o visitante até ela. Um teste confere que nenhum peixe para dentro da pedra. Aos 12 s abre "Vamos conversar?", com e-mail, LinkedIn e currículo. Acontece uma vez só por visitante (`parted`, guardado no aparelho dele). Dentro do navio, da gruta ou debaixo de uma pedra não há espaço (`roomy`): um aviso chama para o mar aberto, e a cena começa lá. Um painel ou o modo foto no meio param o relógio. Com movimento reduzido, só o cartão, depois de 1 s. Usa os bichos que já existiam e quase não pesou por quadro: 4,2 ms sem a cena e 4,5 com ela, em 1920×1080, melhor qualidade.

## Recife maior, mapa novo e cards no celular

- Tudo cresceu por um fator (`WIDE`, 1,3): área 70% maior. Pedras, navio, gruta e nome mantêm o tamanho. Pedras não se encostam e corais grandes têm lugar próprio.
- O mapa virou uma escotilha redonda que segue o Aka. Tocar nela ou apertar C abre o recife inteiro, numerado, com a lista dos lugares e o que já foi visitado. Ele é uma carta pintada (`paint` em `src/map.js`): o fundo desce em folhas de papel recortado, e cada lugar tem o seu desenho. A pintura trabalha 4 ms por quadro, para o nado não travar.
- No celular, o botão Fechar flutuava ao lado do card e encolhia a imagem. Agora tem linha própria e só o conteúdo rola.

## Bichos novos e preloader

- `src/fauna.js`: 24 espécies fixas, mais golfinhos (nadam ao lado do Aka por uns segundos) e tubarão-baleia (atravessa de vez em quando). Todas usam um shader só e se movem na placa de vídeo. Longe ou fora da vista, não são desenhadas.
- Custo medido em 1280×760, na melhor qualidade: de 0,14 a 0,22 ms a mais por quadro.
- A baleia canta quando passa, com o som ligado.
- Preloader: a tela enche de água conforme as etapas reais do carregamento, com o Aka na crista. Some sozinho se o código falhar. As imagens dos cards são baixadas logo depois.
- Quando o Aka salta, os 4 golfinhos saltam junto, cada um com respingo próprio. Se estavam longe, sobem por baixo da água, fora da vista.

## Projetos com arquitetura, modo foto, noite viva e segredos

- Cada card ganhou "Como funciona" (campo `flow` em `src/content.js`: uma linha por etapa, caixas lado a lado trabalham juntas) e "Ver em movimento", uma gravação curta e sem som em `public/work/*.mp4`, baixada só ao clicar. Cada uma tem também uma cópia em AV1 (`*-av1.mp4`), 39% mais leve no total. Quem não toca AV1, como muitos iPhones, recebe a comum. Para uma gravação nova: `ffmpeg -i X.mp4 -an -c:v libsvtav1 -preset 1 -crf 53 -g 300 -pix_fmt yuv420p10le -svtav1-params tune=3 -movflags +faststart X-av1.mp4`. Sem `tune=3`, as cores fracas desbotam.
- Desenhos tirados dos READMEs públicos e dos textos do site. A gravação da IMACARDIOS mostra só a página pública, sem nomes de médicos.
- Antes de abrir um card, a câmera enquadra o lugar por 0,6 s. Apertar E de novo pula. Com movimento reduzido, abre na hora.
- Modo foto (`src/photo.js`, botão "Foto" ou tecla F): mar parado, câmera livre em volta do Aka, imagem salva com nome e endereço. O endereço também está escrito ali: se mudar, troque.
- Som: um filtro corta os agudos conforme a profundidade (`muffle` em `src/sound.js`).
- Noite: corais, algas, rochas, areia e bichos brilham; peixes de recife se recolhem perto dos corais e se mexem menos. Para ver, `?hora=22`.
- Segredos em `src/secrets.js`, sem contador nem prêmio. Quais são e onde estão: `SEGREDOS.md`.
- Estação de limpeza (`src/fauna.js`): camarões e bodiões limpam uma garoupa, que fecha a boca se o Aka chega perto demais.
- Custo medido em 1280×760, na melhor qualidade: cerca de 4% a mais por quadro (de 1,56 para 1,63 ms no recife).

## Recife mais bonito e mais leve

- Beleza: colônias da mesma espécie em cores diferentes (`kin` em `src/species.js`), base escura entre os galhos, sol atravessando folhas finas, corais-mesa com dois andares e anéis, areia sem manchas fortes e com marcas de onda, teia de luz com borda quente e fria. Três novidades: coral-nuvem, coral-pilar e pedrinhas.
- Leveza: a teia de luz é pintada uma vez por quadro numa textura (`createWeb` em `src/light.js`), corais a mais de 40 unidades usam malha leve (`far`, tamanho do cubo que junta vértices), areia e fundo são desenhados por último, cores fixas ficam escritas no shader (`fixed`), e a lista de plantas à vista só é refeita quando a câmera se move.
- Medido girando a câmera, melhor qualidade, por quadro, antes e depois. 1280×760: recife 1,57 e 1,43 ms; aberto 1,43 e 1,22; navio 1,35 e 1,11; nome 0,88 e 0,58. 2560×1440: 3,4 e 3,0; 3,1 e 2,5; 3,1 e 2,4; 2,0 e 1,5.

## Nado, vazios e saída do recife

- Nado: em `src/fauna.js` a onda do corpo ia da cauda para a cabeça em quase todos. Agora vai da cabeça para a cauda, e um teste confere isso. Golfinhos e tubarões com peitorais firmes, peixe-leão e baiacu remam com as nadadeiras, peixe-lua rema com as duas altas, peixe-voador plana, lula pulsa.
- Vazios: 13 montes novos perto da borda e da entrada (`outer` em `src/world.js`) e plantio que procura o ponto mais vazio (`rim` e `deep` em `src/reef.js`). Sem nada por perto, antes e depois: fundo 86% e 16%, entrada 27% e 0%, recife 20% e 4%.
- Fundo (`src/deep.js`): templo com tridente de pedra, chaminés quentes com vermes-tubo, ossada de baleia, corais-lanterna e esponjas de vidro que brilham também de dia. O nome, os baús e 奥山 ficam livres.
- Saída (`src/escape.js`): não há mais parede. A água escurece perto da borda. Nas laterais e na entrada, um peixe gigante engole o Aka e o cospe de volta; atrás do nome, Poseidon bate o tridente e um redemoinho o leva para casa. Da segunda vez é mais curto. Com movimento reduzido, a tela só escurece e clareia. Dentro da barriga (`createBelly`) há paredes com pregas e veias, uma espinha de peixe, uma bota e uma lanterna ainda acesa, para ficar claro que o Aka foi engolido.
- Custo por quadro em 1280×760, melhor qualidade, antes e depois: recife 1,34 e 1,41 ms; aberto 1,16 e 1,28; navio 1,04 e 1,23; nome 0,57 e 0,79.

## Poseidon e o peixe gigante, esculpidos de novo

- Base: fotos do Netuno de Florença, do bronze de Artemísio e de garoupas (mero e garoupa-de-nassau) no Wikimedia Commons. Só para olhar; nenhum arquivo foi baixado ou usado.
- Formas: `tools/sculpt.js` funde sólidos macios numa superfície só e grava `src/sculpt.bin` (Poseidon, 1 MB) e `src/angler.bin` (o peixe, 0,3 MB) com a sombra das dobras em cada ponto. Para mudar uma forma, editar e rodar `npm run sculpt`. Eles chegam depois que o recife abre; até lá, ou se não carregarem, falta o rosto da estátua e a saída é só o escurecer.
- Poseidon: descrito em "Poseidon mais bonito", mais abaixo. A estátua da entrada usa a mesma cabeça.
- Peixe (`src/gulper.js`): um tamboril abissal gigante (trocou o mero), com dentes de agulha, olhos leitosos, chifres, nadadeiras rasgadas, uma fileira de luzes no flanco e a isca na ponta da vara. A vara, a isca, os fios dela, que ondulam, e as barbichas são tubos (`thread` em `tools/sculpt.js`): recortados da massa, coisas tão finas saíam quebradas.
- Cena da isca, 10 s na primeira vez e 6 na segunda: o mar escurece (`uMurk`), uma luz pisca longe (menos de uma vez por segundo, por segurança), o Aka se aproxima, a luz mostra os dentes, apaga, e vem o bote. Depois ele é cuspido no recife. A luz (`uLure`) ilumina de verdade tudo o que está perto. Com movimento reduzido, só o escurecer.
- Corpo sólido: `src/passage.js` faz um mapa de altura de tudo que é sólido e procura um caminho só por água livre. O corpo do peixe curva por esse caminho. Poseidon sobe de um abismo atrás da borda do fundo. Um teste confere, em 49 saídas ao redor da baía, que nenhum dos dois entra no chão ou em algo sólido. O visitante também não atravessa o peixe. Algas moles e outros animais não contam.

## Otimização geral

- Abertura: as esculturas (`src/sculpt.bin` e `src/angler.bin`) não seguram mais a entrada. O recife abre e as esculturas chegam depois, uma por quadro (`arm` em `src/secrets.js` e `src/escape.js`). O rosto da estátua só aparece com o shader pronto; sem isso havia um engasgo de 145 ms, agora são 11.
- Sombra (`createShade` em `src/light.js`): a primeira chamada fotografa o recife; as seguintes só somam o que chegou, porque nessa altura a lista tem só as plantas à vista.
- Visitas seguintes: `vercel.json` guarda `/assets` por um ano (o nome do arquivo muda quando o conteúdo muda) e `/work` por um dia. Ao trocar uma imagem em `/work` mantendo o nome, quem já visitou pode ver a antiga por alguns dias.
- `vite.config.js` avisa o navegador logo no HTML sobre o recife e as duas letras da primeira tela.
- Quadro: os valores comuns do mar vão num bloco só por imagem (`block` e `wired` em `src/gouache.js`), em vez de um envio por material. Todo material que usa `common` precisa de `...wired`. Luzes de lanterna, água-viva e do Aka só são calculadas onde alcançam.
- Imagem conferida por comparação de pixels com a versão anterior, sete lugares, dia e noite: iguais, fora as bolhas, que são sorteadas.
- Placa de vídeo em 2560×1520, melhor qualidade, antes e depois: recife 2,56 e 2,44 ms; aberto 2,70 e 2,53; navio 2,69 e 2,56; nome 1,73 e 1,64. O que restava era a pintura de cada ponto, ver "Leve no computador fraco e no forte".

## Links por projeto, menu do celular e animais com mais detalhe

- Endereço por projeto: `/#imacardios`, `/#dungeon`, `/#predictiq`, `/#aether`, `/#apartamento` (também em `/en/`). Abre o cartão direto. Todo painel é um passo no histórico, então o botão voltar fecha (`remember` em `src/panels.js`). Sem WebGL, o link rola até o projeto.
- Visitas: o script da Vercel não conta mais sozinho (`disableAutoTrack`), para a troca de endereço não contar em dobro. Quem conta é `visit`.
- Mouse: só é preso quando o mergulho termina (`arrive` em `src/main.js`). Na abertura fica sempre à vista.
- Celular, em pé ou deitado: "Ver tudo" e "Mais"; som, foto, personagem, espetáculos e idioma ficam dentro de "Mais". Na abertura tudo continua à vista.
- Tartaruga: casco alto com quilha e aba, ombros e quadris, nadadeiras com o dobro da espessura, placas com tons próprios.
- Peixes: corpo liso, nadadeiras curvas, escamas, guelra, raios, dorso escuro e brilho frio (`FISHY` em `src/gouache.js`), só de perto.
- Corais e rochas: galhos curvos com ponta redonda, folhas onduladas, pólipos de perto, pé frio e ponta quente, cor que muda conforme o canto da baía, pinceladas nas rochas (`DABS`).
- Placa em 2560×1520, melhor qualidade, antes e depois: recife 2,31 e 2,51 ms; aberto 2,53 e 2,43; navio 2,56 e 2,74; nome 1,64 e 1,68.

## Dez efeitos, saída mais longe e celular deitado

- Chão (`src/bed.js`): uma imagem da baía inteira, com um ponto por unidade, diz à placa de vídeo a altura, a rocha, a grama e a sombra no pé das coisas. Um ladrilho de 512 pontos, pintado uma vez ao abrir, guarda o relevo das ondas de areia, das rochas e das pedrinhas. Relevo, mistura e grama leem essas duas imagens, então o processador quase não trabalha por quadro.
- Relevo: em volta da câmera, uma malha quatro vezes mais fina (20 × 20 unidades) é erguida ponto a ponto, e a malha larga se abaixa sob ela.
- Mistura: onde dois tipos de chão se encontram, aparece o mais alto. Por isso a areia entra nas frestas e as pedrinhas se juntam no pé das rochas.
- Grama: 2.600 tufos numa caixa de 34 unidades que dá a volta em torno da câmera, sempre nos mesmos lugares, num desenho só.
- Luz volumétrica (`shafts` em `src/light.js`): 14 passos por ponto, num quarto do tamanho da tela. Ela lê o ruído das ondas e a foto das sombras, que já existiam, e por isso o recife corta os feixes.
- O canal alfa da imagem leva a distância e o brilho de cada ponto (`signal` em `src/gouache.js`), porque ler a profundidade de uma imagem suavizada custava mais que toda a luz na água. O que brilha não cabe nos dois, então a distância dele é a do ponto vizinho. Um shader escrito fora de `gouache` precisa gravar o alfa com `signal`.
- Noite: o que o Aka mexe acende em azul (`stirred` e `SEA_FIRE` em `src/gouache.js`), e o que é vivo pulsa devagar (`alive`).
- Superfície: anéis em volta da câmera, mais juntos perto dela, sobem e descem com a onda larga. Vista de baixo, ela termina a 140 unidades, onde a névoa já esconde tudo.
- Saída: a cena dos dois gigantes começava a 95% do raio da baía, antes da borda. Agora começa a 125% (`LIMIT` em `src/world.js`): 25 unidades a mais pelas laterais e 46 pelo fundo, ou de 4 a 7 segundos de nado. Atrás da borda o chão despenca 118 unidades, e quem mergulha ali também chama a cena, ao passar de `ABYSS`. O paredão segura o Aka em vez de erguê-lo (`collide` em `src/swim.js`), e a câmera desliza para cima dele quando a parede fica no meio (`hidden` em `src/main.js`).
- Celular deitado: no carregamento, a água subia 6 rem além do topo e a borda de baixo aparecia, com um quarto da tela em branco, e o Aka passava por trás do texto. Conferido em 15 tamanhos de tela. Se o 3D nunca chega, depois de 30 s aparecem o nome e o link dos projetos; antes a tela ficava vazia.
- Página de projetos: `/projetos/` e `/en/projects/` saem do build com o texto pronto (`tools/page.js`, chamado por `vite.config.js`). Abrem sem 3D e sem JavaScript, e os buscadores conseguem ler. `public/robots.txt` e `public/sitemap.xml` apontam para elas.
- Espera: a tela de carregamento já traz "Ver projetos", e `/#projeto` abre o card enquanto o recife é montado.
- Mapa e teclado: tocar num número do mapa abre o lugar, e as setas giram a câmera. Lugares vistos, chaves e o personagem escolhido ficam guardados só no aparelho do visitante (`localStorage`, nome `recife`).
- Placa de vídeo: se o navegador derruba o 3D, um cartão avisa e oferece os projetos. Se a placa volta, a cena é refeita, com as sombras.
- Abertura: o primeiro quadro desenha só o mar, porque de cima ele esconde o recife. A placa segue montando shaders por um ou dois segundos depois de dizer que terminou, e tudo que é desenhado nesse tempo espera por ela. As peças entram depois, conforme ficam prontas (`src/arrival.js`, descrito no fim deste arquivo). Do endereço à tela pronta, servidor local: de 2,97 para 1,18 s.
- Cabeçalhos: `vercel.json` manda uma `Content-Security-Policy` com `default-src 'self'`. Um script, uma fonte ou uma imagem de outro endereço só carrega se for liberado ali. Os PDFs ficam de fora, para não atrapalhar o leitor do navegador.
- Testes: `.github/workflows/testes.yml` roda `npm test` e `npm run build` a cada envio e a cada pull request.
- O que pagou a conta: as plantas perto da lente somem antes da pintura. Antes sumiam durante, e a placa pintava também o que elas escondiam, um quarto do quadro.
- Custo por quadro em ms, placa integrada Vega 8, 1280×720, melhor qualidade:

| Lugar | Dia, antes | Dia, depois | Noite, antes | Noite, depois |
|---|---|---|---|---|
| Recife | 15,5 | 10,8 | 15,3 | 11,2 |
| Chão | 12,9 | 10,4 | 12,9 | 10,5 |
| Aberto | 14,0 | 11,0 | 14,2 | 11,3 |
| Navio | 12,9 | 10,6 | 12,6 | 10,9 |
| Nome | 6,5 | 6,6 | 6,6 | 6,9 |
| Superfície | 9,3 | 8,1 | 9,2 | 8,5 |

Na mesma máquina, nadando no nível 1, de 55,6 para 59,6 quadros por segundo.

## Zoom no celular e troca de personagem

- Zoom: com dois dedos na tela, um deles num botão ou num cartão, a página ampliava. Embaixo d'água o mar usa todos os toques, então não havia como voltar. Agora os dedos rolam, mas não ampliam (`touch-action` no começo de `src/style.css` e, para o iPhone, `gesturestart` em `src/entry.js`). `/projetos/`, `/en/projects/` e a versão sem 3D continuam com zoom, para quem precisa de letra maior.
- Troca: botão "Personagem" ou tecla P. São oito: o axolote rosa e o filhote de tubarão, descritos mais abaixo, e seis peixes: grama-brasileiro, cirurgião-patela, ídolo-mouro, peixe-anjo-chama, *Acanthurus lineatus* e carpa koi. A koi é toda branca, com um círculo vermelho no alto da cabeça, como a bandeira do Japão. A nuca dela é mais achatada, para a câmera, que vem atrás, ver o círculo.
- Peixe novo: um item em `KINDS` (`src/fish.js`), com as medidas do corpo, das nadadeiras e do olho e as cores, e um ramo para o desenho da pele na pintura, onde `uKind` é a posição do item na lista. Um teste confere se os olhos aparecem e se a barriga não raspa na areia.
- Pele dos peixes (`src/fish.js`): as escamas são telhas (`tile`), contadas ao longo e em volta do corpo na própria malha, então a cauda tem tantas fileiras quanto o meio e a escama nunca estica. Cada uma brilha por conta própria quando o peixe se mexe. A tampa da guelra faz sombra, os raios das nadadeiras se abrem na ponta e o olho é de vidro. De longe as escamas somem aos poucos, para não tremer. O axolote não tem escamas, de propósito.
- Rocha (`CRAG`, `weathered` e `arch` em `src/ground.js`): montes, arcos, pedras soltas e tocas das moreias usam uma pintura só. A caverna tem a dela, em `src/cave.js`. Camadas de fundo antigo aparecem na forma e na tinta, com sulco entre uma e outra; por cima crescem musgo, crostas rosa e vermelhas ao sol, laranja na sombra, e coraizinhos-taça dourados que brilham à noite. O grão fino só é calculado a menos de 28 unidades da lente, e a areia não paga nada pela rocha. Custo: 0,1 a 0,2 ms.
- Algas gigantes (`kelp` em `src/species.js`): talos que serpenteiam até a luz, folhas onduladas que esvoaçam e, na base de cada folha, a boia de ar que a mantém de pé. Verde-oliva dourado como o da alga real; à noite as boias acendem como lanternas e uma onda de luz sobe pelo talo. De longe cada folha tem quatro triângulos. Custo: 0,1 a 0,2 ms.
- 奥山 (`blossoms` em `src/secrets.js`): o sobrenome é escrito em corais com flor de cerejeira, de cinco pétalas chanfradas, nervuras e fios de ouro em volta do miolo. As flores ficam meio fechadas e desabrocham em volta do peixe que passa, tudo no shader. De longe cada uma vira uma estrela de pétalas simples (`afar` em `src/crowds.js`). Custo igual ao da escrita antiga, de bolotas.
- Mar da abertura (`surface` em `src/sea.js`): ondulações miúdas quebram o reflexo do sol em lascas com borda de água acesa (perto da câmera elas são menores, para não virarem uma mancha só), o sol atravessa o topo das ondas que ficam na frente dele e a espuma se junta nas cristas e escorre em renda. Custo: 0,2 ms na tela de abertura, que segue a mais leve de todas (5,1 ms).
- Bichos grandes (`trunk` e `sharkFins` em `src/fauna.js`, `blade` em `src/shapes.js`): tubarões, tubarão-martelo, tubarão-baleia e golfinhos têm o corpo desenhado anel por anel, do focinho à cauda, e nadadeiras com espessura, no lugar dos tubos cortados de antes. A pintura de cada um (`uSkin` 11 a 13) traz dorso escuro, ventre claro que sobe pelo flanco, brânquias, boca, pontas das nadadeiras, as fileiras de pontos do tubarão-baleia e a faixa quente do golfinho. São poucos, então o custo não aparece na medição.
- Coral-mesa (`shelf` em `src/species.js`): prateleiras de borda ondulada, com ramos que saem do meio e se bifurcam, anéis de crescimento, dedinhos por cima e a borda clara, que acende à noite. De longe entra uma forma própria, com a mesma borda e sem os dedos. Custo não mensurável.
- Peixes do recife (`fish`, `crest`, `fan` em `src/fauna.js`; `smallFish` em `src/schools.js`; `mouth` e `eyed` em `src/gouache.js`): todos têm boca, dorsal com espinhos na frente e lobo macio atrás, raios que saem da raiz de cada nadadeira e olho redondo. O tang tem a mancha preta e a cauda amarela; o borboleta, a máscara no olho; o anjo-imperador, as linhas douradas. Os outros estão em `src/shoal.js`, descritos no fim deste arquivo. Os miúdos dos corais trocam por uma forma leve a 18 unidades. À noite, quem caça não acende. Custo igual ao de antes, dentro do ruído.
- Bichos do fundo (`moray`, `lobster`, `seahorse`, `eel`, `slug`, `cucumber` em `src/fauna.js`, pelagens 20 a 25): moreia de boca aberta, com dentes e manchas de girafa; lagosta azul com gomos, leque na cauda e duas pinças diferentes; cavalo-marinho com coroa e anéis; enguias com olhos; lesmas em quatro cores, com barra ondulada; pepino com boca. Custo não mensurável.
- Rocha e chão vistos de muito perto (`crag` e `sand` em `src/ground.js`): a borda de cada crosta estreita com a distância, um grão mais fino entra a menos de 11 unidades e uma cópia menor do relevo quebra as manchas do musgo, então nada fica borrado embaixo da lente. Custo não mensurável.
- Coral-repolho e alface-do-mar (`ruffle` em `src/species.js`): folhas redondas que se enrolam em volta do miolo, com lábio na borda; no repolho, pólipos em fileiras só do lado de dentro, faixas de crescimento e borda fina que acende à noite; na alface, rugas a partir do pé. Custo não mensurável.
- Pele dos corais duros (`painted`, `CUPS` e `crust` em `src/species.js`): labirinto no coral-cérebro, pólipos nos galhos e nas colunas, poros nas esponjas, e a crosta rosa virou um tapete de pólipos com disco, franja e boca. A luz é limitada ao tom mais claro antes do desenho, para o sol forte não apagar nada. Custo não mensurável.
- Camarões e vermes-de-pluma (`shrimp`, `COAT` em `src/fauna.js`; `worms` em `src/species.js`): um só camarão para os dois bandos, com carapaça, gomos, leque, antenas longas e duas pelagens (risca branca nas costas ou anéis), e uma versão simples de longe; os vermes viraram duas arvorezinhas de plumas em espiral saindo de um tubo de calcário. Custo não mensurável.
- Caranguejos e estrelas-do-mar (`crab` em `src/schools.js`, `starfish` em `src/species.js`): o caranguejo ganhou carapaça larga com dentes na borda, pinças que abrem (as da lagosta, `claw`), uma maior que a outra, quatro pares de pernas com juntas e brilho nos olhos, um em cada três é azul; a estrela ganhou braços gordos, cada um dobrado de um jeito, com fileiras de botões e barra listrada. Os dois têm versão simples de longe. Custo não mensurável.
- Plantas moles sem quinas nem manchas (`kelp`, `bush`, `whips` em `src/species.js`): folhas da alga gigante com nove anéis, nervura e boias em forma de pera; algas vermelhas em que cada lâmina continua a curva da anterior, com barra clara e risco no meio, e versão simples de longe (antes não tinha); chicotes-do-mar cobertos de pólipos de oito braços, que brilham à noite. Custo não mensurável.
- Corais moles em flor e ouriços listrados (`cloud`, `urchin`, `polyps` e `flowered` em `src/species.js`): as bolas do coral mole ficaram cobertas de pólipos de oito braços, como uma cerejeira, com agulhas de calcário no tronco; metade dos ouriços tem espinhos com anéis, com espinhos curtos entre os longos e cinco fileiras de pontos na casca. De longe os pólipos viram só um tom mais claro, sem triângulos.
- Menos tinta por quadro: chão, pedras e caverna são pintados só pela frente (antes eram dos dois lados), o que está perto é desenhado primeiro (uma multidão conta pela sua peça mais próxima, ver `cullPlants`) e a estátua não leva mais a metade enterrada na areia. Medido em 1280x720: cerca de 0,4 ms a menos no recife inteiro e 0,7 ms ao lado da estátua, com a mesma imagem. O túnel da caverna estava virado do avesso, o que só aparecia agora; o teste das formas de um lado só passou a olhar também as pedras
- Carne redonda: os braços do coral-tocha e do coral-martelo e a anêmona perderam as quinas (mais anéis só de perto); a anêmona virou anêmona-bolha, com um bulbo e um anel claro sob cada ponta e tons que se misturam (`tone: 'soft3'` em `painted`). As lanternas do fundo, antes bolas soltas do galho, são sinos com nervuras pendurados em hastes curvas, com a luz no fundo do sino. De longe, `halved` usa os mesmos pontos com metade dos lados: anêmona de 5,9 mil para 1,4 mil triângulos já a 16 unidades, lanterna de 4,8 mil para 1 mil
- Leque-do-mar com ramos: a tinta recorta de uma folha curva ramos que se bifurcam cada vez que a distância ao pé dobra, barras em alturas próprias entre eles e pontas soltas na borda; nenhum fio fica mais fino que um ponto da tela, então de longe não cintila (168 triângulos, antes 200). Os testes passaram a olhar um único recife, montado na ordem do `main.js`: antes cada teste plantava outro por cima, com outros dados, e um deles falhava num recife que o visitante nunca vê
- Todos os personagens usam o mesmo shader, então trocar não monta nenhum. A primeira vez leva até 26 ms, e as seguintes, 4. Os retratos da tela de escolha são pintados na hora por ele mesmo: a tela abre em 33 ms na primeira vez e em 7 nas seguintes.
- Botões: com um a mais, a barra quebra a linha antes de encostar no mapa. Em tela baixa, "Mais" abre para o lado, para não cobrir a alavanca, e os oito personagens ficam numa linha só.
- Falas e cartão "Para nadar" (`say` em `src/main.js`, `.speech` em `src/style.css`): com o cartão aberto, a fala fica à direita dele, ou acima em janela estreita. Em celular pequeno ou deitado não cabem os dois, então o cartão some enquanto alguém fala.
- Abertura: o peixe e a areia são as primeiras peças a ficar prontas (`arrival.call` em `src/main.js`).
- Referências: fotos no Wikimedia Commons. Só para olhar; nenhum arquivo foi usado.
- Placa Vega 8 em 1600×900, com o peixe enchendo a tela, por quadro, antes e depois: 14,7 e 13,8 ms.

## Poseidon mais bonito

- Cada material é uma superfície própria (`tools/sculpt.js`), então a borda entre pele, ouro e pano é nítida de perto.
- Cabelo, barba, bigode e sobrancelhas são mechas feitas uma a uma, que ondulam na água. A coroa tem tridentes pequenos, pérolas e uma pedra azul. Ombreiras em concha, três placas embaixo de cada uma, braçadeiras com a onda grega gravada, colar de pérolas, cinto largo e manto púrpura com borda de ouro, preso por dois broches.
- Ele respira, o manto sobe e desce com a onda, e a mão aberta manda voltar.
- A sombra das dobras e a luz que vem do ombro já estão calculadas no arquivo. A pintura (`src/escape.js`) só soma o reflexo da água no ouro, nas pérolas e nas pedras.
- Custo da cena dele: de 7,2 a 7,4 ms por quadro. O recife custa 10,6 na mesma medida.
- Desenhar só a frente das faces dele pouparia mais 0,5 ms, mas pediria um arquivo maior. Ficou de fora.

## Doze corais novos

- Coral-sol, coral-tocha, coral-cérebro-aberto, coral-bolha, coral-cravo, coral-cogumelo-de-placa, coral-martelo, Scolymia, coral-cálice arco-íris, Zoanthus, coral-cravo-fogo-de-artifício e gorgônia-leque. Cada um tem forma, desenho e cores próprios em `src/corals.js`, e todos usam o mesmo shader.
- São 346 colônias, em canteiros de seis espécies (`BEDS` em `src/reef.js`) ao longo do caminho da entrada até o navio e ao lado das rochas. Há um de cada no convés. As plantas antigas abrem espaço para eles.
- De noite cada um brilha na sua cor. De longe usam uma forma mais leve, e a rede da gorgônia é um desenho sobre uma folha lisa.
- Coral novo: uma função que faz a forma, um item em `CORALS`, um ramo para o desenho na pintura, onde `uWho` é a posição na lista, e um lugar em `BEDS`. Em desenhos que usam `round`, o número de lados precisa ser par.

## Axolote rosa

- É o sétimo personagem (`axolote` em `KINDS`, `salamander` em `src/fish.js`): cabeça larga e sorridente, sardas, seis brânquias de pluma, quatro pernas com dedos e um véu em volta da cauda.
- Devagar, as pernas remam e as brânquias ficam abertas. Rápido, tudo se dobra para trás e só a cauda empurra. Parado, as brânquias tremem de vez em quando. O movimento é feito na placa de vídeo (`src/gouache.js`).
- O rastro de luz nasce na ponta da cauda de cada personagem (`stern` em `src/fish.js`). Ele fica mais fraco quando a câmera olha ao longo dele, porque de noite virava um farol que tapava o recife.
- Custa 0,04 ms a mais por quadro que o grama-brasileiro.

## O que pagou os corais e o axolote

- Formas fechadas são desenhadas só pela frente (`side: FrontSide`). Folhas, redes, véus e tubos abertos continuam com os dois lados (`leafy`), e também os bichos e a tampa dos baús: o corpo deles é aberto em alguma ponta, e só pela frente faltava a testa do golfinho e o tampo do baú. Um teste confere se nenhuma peça ficou do avesso, porque ela sumiria.
- O navio e o templo dividem os cantos das peças: 0,2 ms a menos.
- O que está a mais de 170 unidades, onde a névoa já esconde tudo, não é desenhado: até 0,4 ms a menos.
- Montar o recife leva 447 ms em vez de 490, sem mudar nenhuma planta de lugar.
- Custo por quadro em ms, placa integrada Vega 8, 1280×720, melhor qualidade. "Antes" é o site sem os corais e sem as economias:

| Lugar | Dia, antes | Dia, depois | Noite, antes | Noite, depois |
|---|---|---|---|---|
| Entrada | 11,3 | 11,2 | 11,8 | 11,8 |
| Recife | 10,7 | 10,6 | 11,1 | 11,1 |
| Chão | 10,0 | 10,1 | 10,6 | 10,6 |
| Aberto | 11,4 | 10,4 | 11,6 | 11,3 |
| Navio | 10,8 | 10,2 | 11,1 | 10,5 |
| Nome | 6,7 | 6,3 | 6,9 | 6,5 |

## O recife esculpido

- Ferramenta: a massa de modelar do Poseidon virou `tools/clay.js`, e com ela `tools/animals.js` faz os bichos (`src/animals.bin`, 311 KB) e `tools/carvings.js` as figuras do navio e do templo (`src/carvings.bin`, 285 KB). `npm run sculpt` refaz tudo. Os arquivos chegam depois que o recife abre, primeiro os bichos. Até lá uma malha vazia com o nome da peça guarda o lugar.
- Tartaruga, baleia-jubarte e polvo: placas, cracas, sulcos e ventosas são forma, não pintura. Os olhos seguem o Aka. O polvo se deita sobre a rocha onde mora (`arm` em `createOctopus`), seja qual for a rocha.
- Corais antigos: pontas redondas, e nenhum em cima de outro. Quem planta reserva o chão que cobre (`claims` em `src/reef.js`), e um teste confere os mais de 2.500.
- Nome (`src/name.js`): letras talhadas, com o desenho japonês das ondas na face, quebradas um dia e coladas com ouro. Corais crescem no alto delas (`ledges`).
- Baús (`src/chest.js`): tábuas, ferragens com rebites, fechadura. O tesouro de dentro só é desenhado com a tampa aberta.
- Navio (`src/carvings.js`): na proa caída, um carneiro em homenagem ao Going Merry, o navio do Luffy em One Piece; o desenho original é do autor da série. Na popa, conchas, volutas e delfins dourados. As janelas acendem à noite.
- PredictIQ (`src/compressor.js`): o compressor de ar do trem, com motor, correia que gira, torres de secagem, mostradores e a caixa que escuta tudo.
- Cabines do navio (`src/relics.js`): IMACARDIOS é um coração de esmalte com coronárias de ouro, e o eletrocardiograma corre no anel em volta, no ritmo da batida. AETHER é um planetário de latão, com oito planetas pintados por conta, cada um na sua velocidade, e as órbitas têm folga para nenhum tocar no outro. Apartamento 3D é a maquete sobre a planta: manhã, meio-dia, tarde e noite passam em 32 segundos, e o sol entra só pelas janelas.
- Achados (`src/finds.js`): garrafas, chaves e os cinco tesouros usam uma pintura só. O vidro da garrafa é uma superfície fechada: a carta enrolada e as luzinhas de dentro são achadas pela pintura ao longo da linha de visão, sem transparência para o cartão ordenar. O cadeado é um coração com um batimento gravado, a agulha da bússola aponta sempre para o fim da trilha, a engrenagem teimosa cede um dente por vez, o pergaminho acende uma linha por linguagem e a pedra de luz tem oito vidros, um por versão da luz.
- Águas-vivas (`createJellies` em `src/jellies.js`): o sino é desenhado do avesso, de propósito, e por isso parece de vidro: vê-se a parede de trás e a cúpula de dentro. Fios e braços são fitas que viram para a câmera, com ondas no shader. Três cores, uma por indivíduo. Só as que a câmera vê são desenhadas (`view` em `src/crowds.js`), e as de longe usam uma forma de 438 triângulos em vez de 2.536.
- Fumarolas (`vents`, `pipe` e `smoke` em `src/deep.js`): crosta com bordas de água quente e chaminezinhas do lado, boca aberta com brasa dentro e fumaça que nasce, incha e some no shader, sem nada calculado por imagem. A fumaça nunca tapa a lente nem o peixe. Uma malha por grupo, para a placa pular os que não aparecem. Os vermes-tubo (`tubes` em `src/species.js`) têm plumas que se recolhem quando o peixe chega. Custo: 0,2 ms de frente para o maior grupo. São dois grupos: o terceiro, ao lado do templo, deu lugar ao vulcão.
- Vulcão em repouso (`cone` e `CRUST` em `src/deep.js`; lugar e medidas em `VOLCANO`, `src/world.js`): montanha com sulcos, crosta, ferrugem, enxofre, areia no pé e pedras soltas em volta, sempre à vista e com fumaça. Fica sozinha atrás da entrada, na ponta oposta ao nome, a uns 40 m da construção mais próxima. `floor()` já conta a montanha, para bicho e visitante não entrarem nela; `bottom()` é o chão sem ela. As rachaduras de brasa somem quando ficam mais finas que um pixel, senão virariam pontos piscando. Custo no nível 3, Radeon integrada: igual na vista da entrada, 1,7% mais leve no templo e 0,5 ms a mais só para quem olha para ela.
- Ossada de baleia (`bones` e `bone` em `src/deep.js`, crânio em `tools/carvings.js`): crânio esculpido com maxilares arqueados, 34 vértebras com espinhos e costelas em arco, altas o bastante para o peixe passar nadando por baixo do lombo. As costelas têm colisão, e o chão em volta é reservado antes do plantio, para nenhum coral nascer atravessado nos ossos (`src/reef.js`). Custo: 0,4 ms de perto, nada de longe.
- Templo (`src/deep.js`): colunas com 20 caneluras, frontão com hipocampos, um trono de concha com delfins. O mármore é um só para o templo, a estátua e a mão (`MARBLE` em `src/gouache.js`): veios, musgo que nasce nas juntas e rachaduras que brilham à noite.

## O que pagou as esculturas

- Forma leve de longe para cada peça pesada (`userData.folds` e `lighten` em `src/crowds.js`). A troca acontece onde a diferença já é menor que um ponto da tela, então não aparece. Como a forma é feita: ver "Leve no computador fraco e no forte".
- O que está a mais de 130 unidades não é desenhado: ali a água deixa passar 2% da diferença de cor.
- Custo por quadro em ms, placa integrada Vega 8, 1280×720, melhor qualidade, antes e depois das esculturas:

| Lugar | Dia, antes | Dia, depois | Noite, antes | Noite, depois |
|---|---|---|---|---|
| Entrada | 11,2 | 10,5 | 11,8 | 11,2 |
| Recife | 10,6 | 10,2 | 11,1 | 10,6 |
| Chão | 10,1 | 9,9 | 10,6 | 10,8 |
| Aberto | 10,4 | 11,0 | 11,3 | 11,0 |
| Navio | 10,2 | 10,8 | 10,5 | 11,1 |
| Nome | 6,3 | 7,2 | 6,5 | 7,6 |

## Caverna, cardume e moreias na toca

- Caverna (`src/cave.js`): um tubo de pedra em camadas, com covas, estalactites, estalagmites e colunas. Oito grupos de cristais (`gems` em `src/world.js`) iluminam a rocha em volta, fios de larvas luminosas pendem do teto e o sol cai por uma fenda em cima do compressor. Dois cardumes de peixes-lanterna moram no escuro, e um jardim de corais cresce em volta da boca (`MOUTH` em `src/reef.js`).
- De dentro dela só é desenhado o que aparece pela boca ou pela fenda (`walled` em `src/crowds.js`).
- Cardume (`src/shoal.js`): palhaço, peixe-leão, mandarim, papagaio, napoleão, baiacu, peixe-lua, barracuda, raia-chita, lula, ermitão e peixe-lanterna. As nadadeiras são pele esticada entre raios que ondulam um a um, e as escamas são telhas, como as do Aka. Bicho novo: uma função que faz a forma, um item em `SKINS` com a pintura e um na lista de `src/fauna.js` com tamanho, cores e casa.
- Moreias: cada uma olha de dentro do buraco da sua pedra (`burrow` em `src/ground.js`). Os lugares (`BURROWS` em `src/world.js`) ficam ao pé dos montes, onde o chão é plano o bastante para a areia não tapar o buraco. Um teste confere se há pedra em volta de cada uma e nada na frente.
- Custo numa RTX 5060, 1280×760, melhor qualidade: igual ao de antes em quinze dos dezesseis lugares medidos, com diferença de até 0,02 ms. A vista da boca da caverna subiu de 0,59 para 0,73 ms de dia e de 0,64 para 0,78 à noite, por causa dos corais em volta dela. Ainda é mais leve que a entrada do recife (0,78 e 0,82).

## Mergulho sem travada, luz no fundo e paredes que contam

- Arquivos: `src/reef.js` e `src/animals.js` foram divididos. `species.js` tem as formas das plantas, `ground.js` a areia e a rocha, `crowds.js` o que é desenhado e com que detalhe, `reef.js` o plantio; `schools.js` tem os cardumes, `jellies.js` as águas-vivas. A ordem dos sorteios não mudou, então nada saiu do lugar.
- Mergulho (`src/arrival.js`): os shaders são montados em lotes pequenos, em segundo plano, e cada pintura é desenhada uma vez onde ninguém vê antes de entrar. Quem mergulha cedo demais espera sobre a água, com um aviso, por até 4 s (8 no Firefox). Clicando na hora, numa RTX 5060 com 16 threads: de 3,5 s parados para um tranco de 61 a 82 ms.
- Firefox: ele não avisa quando um shader está pronto e monta um de cada vez, na mesma fila dos desenhos. Pedir todos de uma vez parava a página por 12 s. Agora cada um só entra na fila depois que o anterior sai, com o mar se mexendo no meio, e a maior parada é de 0,9 s. O trabalho total é o mesmo, 21 s: quem clica em Mergulhar 3 s depois de abrir nada 11 s depois do clique. Chrome e Safari seguem como antes.
- Primeira tela: as 53 clínicas e os mais de 5.000 laudos por mês aparecem embaixo do cargo, nas duas línguas.
- O Aka salta da água na primeira tela, uns 3 s depois de ela abrir e depois a cada 10 s (`greet` em `src/main.js`). É o salto do jogo, com o mesmo respingo. Não salta com movimento reduzido nem com um painel aberto.
- Embaixo d'água o mar prende o mouse, então cada botão mostra a letra da tecla dele (V, M, F e P). O texto vem de `aria-keyshortcuts`, no HTML. No celular a letra não aparece.
- Página perdida (`404.html`): descrita em "Página perdida, viva", no fim. Aparece em qualquer endereço que não existe: no site publicado, pela Vercel; no computador, por `lost` em `vite.config.js`.
- Parte funda (`pools` e `uFire` em `src/gouache.js`): a água é mais escura, e o sol desce em fachos sobre o nome, o templo e a ossada. As chaminés, a boca do vulcão e as lâmpadas de pérola do templo iluminam o que está em volta. Custo: de 5% a 7% a mais ali, que segue mais leve que a entrada.
- Paredes das cabines (`src/murals.js`): o papel do eletrocardiograma corre no ritmo do coração da mesa, com 53 marcas na margem, uma por clínica; uma carta do céu leva um viajante do Sol a Netuno; a planta do apartamento se desenha a giz, e ao lado o sol das quatro horas entra pela janela no mesmo relógio da maquete. Uma malha e uma pintura só. Como tapam a madeira, que é mais cara, as cabines ficaram de 2% a 9% mais leves.
- Testes no navegador (`tools/browser.js`, `npm run test:browser`): montam o site e o visitam num Chrome de verdade, com os cabeçalhos de `vercel.json`. Mergulham, inclusive do jeito do Firefox, nadam, abrem um projeto pelo mapa e pelo endereço, tocam uma gravação, viram o celular, e abrem o site com movimento reduzido (onde conferem o final do passeio), sem JavaScript, sem placa de vídeo e num endereço perdido. Precisam do Chrome instalado. Sem placa de vídeo, como no GitHub, levam alguns minutos. Não abrem janela nem prendem o mouse de quem está usando o computador.

## Leve no computador fraco e no forte

- A imagem é a mesma. Comparada ponto a ponto com a versão anterior, na mesma resolução: 19 lugares, de dia, de noite e na tempestade, nos quatro níveis. Diferença média de até 0,3 de 255, fora as bolhas, que são sorteadas.
- Custo por quadro em ms, antes e depois:

| Placa e tela | Nível | Antes | Depois |
|---|---|---|---|
| Radeon integrada, 1280×720, média de 19 lugares | 0 | 17,5 | 11,0 |
| Radeon integrada, 1920×1080 | 0 | 31,7 a 34,7 | 22,2 a 25,8 |
| Radeon integrada, 1920×1080 | 1 | 29 a 33 | 16,2 a 19,4 |
| Radeon integrada, 1920×1080 | 2 | 23 a 30 | 12,1 a 15,7 |
| Radeon integrada, 1920×1080 | 3 | 15 a 20 | 9,9 a 12,5 |
| RTX 5060, 3840×2160 | 0 | 3,7 a 4,0 | 2,8 a 3,2 |

- Os níveis desta tabela são os quatro daquela época. Os sete de hoje estão em "Qualidade automática", e os números deles na próxima seção.
- Primeira tela: de 1,52 para 1,05 s na RTX 5060; de 3,6 para 3,2 s na Radeon com o processador quatro vezes mais lento.
- Cor da água (`createVeil` em `src/light.js`): toda tinta se desfaz nela com a distância. É pintada uma vez por quadro, num quarto do tamanho, e o resto só a consulta. O dente do papel vai junto e só é refeito quando a tela muda de tamanho.
- Desvios de verdade (`apart()` em `src/gouache.js`): num `if` em que nenhuma textura é lida, o Direct3D calcula os dois lados e joga um fora. Somar `apart()`, que vale sempre 0, obriga a escolher. Dentro de um desvio assim, textura só com `textureLod` ou `textureGrad`, e a largura do contorno (`edge`) vem de fora.
- Mapa do que está perto (`uNearby` e `lookAround` em `src/gouache.js`): a caverna, as lâmpadas, o fogo, as águas-vivas e o peixe só iluminam em volta. O mapa diz, de 4 em 4 unidades, quais deles alcançam o lugar. Na maior parte da tela, nenhum.
- Sombra em blocos (`uBlocks` em `src/light.js`, `shaded` em `src/gouache.js`): uma cópia pequena da foto da sombra guarda a menor e a maior profundidade de cada bloco. Quase todo ponto se resolve nela, sem as cinco leituras da foto grande.
- Navio (`HOLLOW` em `src/wreck.js`): a forma do casco é desenhada antes, sem cor, e a parede da frente tapa as outras dez antes de serem pintadas. Dentro dele o quadro custa a metade.
- Formas leves (`src/fold.js`): as arestas que menos mudam a superfície, a luz e a tinta são dobradas, uma a uma, em outra linha de execução. Antes, pontos que caíam no mesmo cubo viravam um, com o processador principal parado.
- Grama (`lawn` em `src/ground.js`): só os tufos que crescem e estão à vista vão para a placa.
- Abertura: os shaders da primeira tela começam a ser montados antes de o recife ser feito (`prepare` em `src/light.js`, `afloat` em `src/main.js`).
- Tentado e desfeito: desenhar antes só a forma do chão, como no navio. Na Radeon integrada, uma imagem em cada 230 saía com lascas pretas. O motivo só foi achado depois: ver "Forma antes da tinta" em "Seis espetáculos".

## Leve no mais fraco, lindo no mais forte

- Na mesma Radeon de duas unidades, em 1920×1080, com o site escolhendo sozinho: na água, de 54 para 68 quadros por segundo; no mergulho, de 47 para 98. Ele fica no nível 4.
- Custo por quadro ali, média de entrada, mar aberto, navio e nome:

| Nível | Milhões de pontos pintados | ms |
|---|---|---|
| 2 | 2,1 (a tela inteira) | 22,2 |
| 3 | 1,2 | 16,5 |
| 4 | 0,8 | 12,5 |
| 5 | 0,5 | 9,3 |
| 6 | 0,3 | 6,4 |

- RTX 5060: o nível 0 custa em média 4,0 ms em 1920×1080 e 6,4 em 2560×1440.
- Ampliação (`enlarge` em `src/light.js`): do 3 em diante a imagem é pintada com menos pontos e ampliada ao longo das bordas, não através delas.
- Rede de luz (`createWeb`): uma folha de luz atravessa as ondas, entorta e cai mais clara onde se amontoa, uma cor de cada vez. Uma imagem de 512 pontos por quadro serve a tudo, em todos os níveis, por 0,2 ms na Radeon.
- Plantas (`cullPlants`): nos níveis mais leves, metade das miúdas aparece só perto da lente. Antes sumia de vez.
- Níveis 0 e 1 (`rich`): sombra de quem nada (`createPassing`), feixes presos aos fios da rede de luz, escurecimento entre as coisas próximas, brilho suave no sol da areia, 60% mais peixes nos cardumes, o dobro de grama e de plâncton e corais vistos 25% mais longe. O 0 ainda pinta dois pontos para cada um da tela, e as redes de coral ficam sem serrilhado.
- Os peixes e a grama a mais têm sorteio próprio, então nada mudou de lugar. Na barriga do filhote cabem no máximo 20 peixes em qualquer nível, para a caça ser a mesma.

## Tudo assentado no chão

- De perto, a rocha descia até 0,48 por causa do relevo, e o que crescia nela ficava no ar. O relevo ficou mais raso (`groundAt` em `src/bed.js`): de 0,09 para baixo a 0,07 para cima.
- `floor` em `src/world.js` é a altura calculada. A desenhada é mais baixa nas cristas, e `drawn` em `src/bed.js` diz qual é. Quem planta usa `drawn`.
- Plantas (`hangs` em `src/reef.js`): as largas se inclinam com o chão, as altas entram mais fundo e as chatas o acompanham. Antes, de perto, metade ou mais das plantas de sete espécies tinha um lado no ar, até 1 unidade; agora nenhuma passa de 0,2. Um teste confere todas.
- Bichos que andam (`walk` em `src/bed.js`): o corpo inteiro sobe, desce e se inclina com o chão de onde está, e não com o da casa dele.
- O que se deita no chão usa a inclinação dele (`steep` em `src/world.js`): baús, pedaços do templo, moradores do fundo.
- Navio (`src/wreck.js`): a carga espalhada seguia o casco tombado, com um lado no ar e o outro debaixo da areia. `sandy` dá a altura da areia vista do navio. A âncora e a corrente aparecem inteiras, e as lanternas das escotilhas pendem de uma barra.
- Proa: desceu 0,2, até encostar na areia. O musgo segue a posição no mundo: com 0,3 ele cobria o bronze do canhão.
- Ossada: cada vértebra alcança a seguinte. Letras: nenhum coral nasce dentro delas (`row` em `src/name.js`).
- Flutuam de propósito: garrafas, chaves, achados e as peças dos projetos sobre as mesas.

## Filhote de tubarão

- É o oitavo personagem (`tubarao` em `KINDS`, `blades` em `src/fish.js`) e o único que morde. Tem o tamanho do Aka: o rabo de um adulto, quase três vezes maior, atravessaria as paredes das cabines. Projetos e mapa funcionam com ele como com os outros.
- Aparência: dorso azul-crepúsculo (`dusk` em `src/gouache.js`) com pintas claras, que brilham de leve à noite, sob a rede de luz da água; barriga branca, mais chata que a dos peixes (`round` em `KINDS`); nadadeiras de ponta escura que o sol atravessa; brânquias que respiram, dentinhos e olhos com um anel verde-água, que piscam. O rabo bate mais devagar que o dos outros (`beat`). A mandíbula abre no shader (`uJaw`).
- Caça (`src/hunt.js`): ele morde sozinho quando o focinho encosta num peixe, então o celular não ganhou botão. Só os dois cardumes são comida. A boca abre, um caroço desce pela garganta e a barriga cresce. Com 20 peixes (12 ou 13 nos níveis que desenham menos) vem o arroto.
- Arroto, 4,6 s: a barriga incha, treme e solta um soluço; a boca escancara e todos saem juntos, vivos, aos poucos, numa nuvem de bolhas, enquanto a barriga murcha. Eles saem tontos, rolam, balançam e voltam para o cardume, que recua para dar lugar. Enquanto dura, o filhote não nada, mas dá para girar a vista.
- A câmera do arroto fica ao lado dele, um pouco à frente (`beside` em `src/main.js`), onde nada tape a cena. Se não há lugar assim, a barriga cheia espera até 4 s, e depois ele arrota com a câmera atrás, como sempre acontece na caverna, no navio e com movimento reduzido.
- Todos saem de uma vez quando o visitante troca de personagem e quando começa o final do passeio, em que ele não morde.
- Medo (`createSchool` em `src/schools.js`): os outros personagens continuam sem alcançar ninguém. Do filhote os peixes fogem um pouco mais devagar do que ele vem, e cada vez pior a partir do terceiro segundo sem mordida, para ninguém caçar à toa (`swim.hunts`).
- Dificuldade acertada com visitantes simulados, de mouse e de polegar: do primeiro peixe ao arroto, quase sempre de 20 a 90 s. A rodada mais longa, de polegar no nível mais leve, passou de dois minutos.
- As bolhas levam ao cardume até o primeiro arroto. Depois voltam a levar aos projetos.
- Sem placar, sem relógio e sem sangue, de propósito.
- Custo por quadro não mensurável, nem durante o arroto. O shader dos personagens, um só para todos, leva 1,2 s para ser montado na primeira visita, em segundo plano; antes do filhote eram 0,8 s.
- Contas do processador, com qualquer personagem: nadando depressa atrás de um cardume, com o processador quatro vezes mais lento, um quadro caiu de 5,1 para 3,0 ms. A lista do que a lente vê (`cullPlants` em `src/crowds.js`) tem mais folga em volta e vale por mais tempo (`TURN`), e os laços dela, da grama e da correnteza usam números soltos no lugar de vetores. Quem perguntar com `view.sees` por algo longe deve somar ao raio 0,06 da distância, como as águas-vivas.

## Página perdida, viva

- Cena (`src/adrift.js`): o Aka, o mar e o peixe gigante são os do recife, sozinhos na água escura, com a isca como única lâmpada.
- A luz chama a cada 6 s. O Aka chega perto, uma vez sim, outra não, perto demais, e recua quando ela apaga; aí os olhos do gigante brilham. O Aka segue o mouse ou o dedo e volta para a luz depois de 5 s sem ninguém. O gigante vira devagar atrás dele, dá o bote em quem fica 1,1 s ao alcance, e erra.
- "Voltar ao recife": o gigante engole a tela em 0,95 s e o recife abre. Clique com Ctrl ou Shift e "Ver projetos" seguem como em qualquer página.
- Imagens (`src/lost-*.webp`, `src/lost.css`): o mesmo instante, no escuro e com a luz. Aparecem na hora e ficam até a cena estar pronta, que continua a luz de onde ela está. Ficam de vez sem JavaScript, sem placa de vídeo, com movimento reduzido, se a placa perde a cena ou se nem o nível mais leve passa de dez quadros por segundo.
- Quem mudar `POSES` refaz as imagens: em `npm run dev`, `__adrift.at(0)` e `__adrift.at(2.4)`, com `update(0)` e `draw()`, dão o escuro e a luz em 1920×1080 e em 900×1700. A parte que fica à vista (`at`) é a mesma do `background` em `lost.css`.
- Peso: 0,6 MB, com letras e imagens. A parte 3D (`swim-*.js`, 200 KB) virou um arquivo que o recife usa também, então quem volta já tem. As páginas do recife pedem os dois arquivos de uma vez (`hints` em `vite.config.js`).

## Seis espetáculos

- Não há painel nem botão. Cada um é acordado de um jeito próprio, dentro do recife, a qualquer hora e quantas vezes o visitante quiser (`SHOWS` em `src/shows.js`):
  - Vulcão: espiar dentro da cratera. A primeira baforada joga o visitante para o lugar de onde se vê a montanha inteira.
  - Briga: encostar nos tentáculos que saem da areia, diante do nome. Eles se enterram e a água escurece.
  - Carona: chegar perto da baleia e apertar E, ou tocar no aviso. Ela passa a cada dois minutos, mais ou menos.
  - Nascimento: chegar perto do leque vermelho e ficar parado. A lente se aproxima sozinha.
  - Desova: encostar na pérola que um coral segura, no jardim. Ela sobe, e onde chega à superfície abre a lua.
  - Dragão: saltar da água como koi.
- Os tentáculos e o coral da pérola ficam em `src/lures.js`: uma pintura só, três malhas, até 0,2 ms perto deles e nada longe. Somem enquanto o espetáculo deles acontece e voltam depois.
- Quem chega perto ouve, uma vez por visita, o que fazer (`tells`), e nessa hora o espetáculo é baixado. Quem nada 14 s sem ouvir nada recebe um aviso que leva ao vulcão, uma vez só por visitante (`hint` em `src/main.js`). Entre um e outro passam 15 s. Com movimento reduzido, todos começam depois de um escurecer, com o visitante já no lugar.
- Vulcão (`src/volcano.js`, 41 s): a montanha que já está lá acorda. As rachaduras acendem da boca para baixo, ela prende a respiração e estoura cinco vezes. Cada onda de choque chega ao visitante com atraso, empurra e dobra as plantas. Pedras caem com rastro de bolhas, a cinza sobe em coroa com raios, a lava desce pelos sulcos até a areia e os peixes do fundo fogem. Depois esfria e volta a ser paisagem. Ela não nasce do chão de propósito: de pé o tempo todo, marca a entrada, e o espetáculo só troca a pintura da mesma malha.
- Cachalote contra lula gigante (`src/duel.js`, 60 s): cada estalo dele ilumina o mar e o mostra mais perto. Ele dá uma cabeçada, ela rodopia, laça a cabeça dele e é rebocada; os dois sobem em parafuso e batem na areia. O estalo mais alto a deixa branca e apagada. Ela acorda diante do visitante, a cor volta a partir do olho, e ele ataca outra vez. O redemoinho leva o visitante junto e a baleia salta diante da lua com a lula na cabeça. No fim ele passa com as marcas das ventosas na testa.
- Na briga, `HUNT`, `RISE`, `LAST` (baleia), `PREY`, `LOOSE`, `SINKS` (lula) e `TAKEN` (visitante) dizem onde cada um está em cada segundo; os tempos dos atos ficam no alto do arquivo. Quem mexer neles confere se nada dá salto fora dos dois cortes: a saída da água e a volta.
- Durante a briga não há outro bicho no mar (`alone` em `src/duel.js`, `empty` em `src/shows.js`). A água escurece por meio segundo enquanto eles saem e quando voltam. Se o visitante nada para mais de 70 m dali, eles voltam antes do fim.
- Boca da cachalote: `jawAt`, `jawWide` e `jawTall` fazem a mandíbula, `hull` cava no corpo o lugar dela e `toothAt` põe os dentes. Fechada, nenhum dente aparece. Quem mudar a mandíbula confere o braço 6 da lula, preso entre os dentes.
- Carona na baleia (`src/ride.js`, 54 s): ela sobe por trás, leva o visitante nas costas, desce, acelera, salta inteira para fora do mar e cai de lado sobre a lente. Também dá para subir nela quando ela passa, com E.
- Noite da desova (`src/spawning.js`, 56 s): os corais soltam milhares de pérolas rosa numa onda que parte do visitante. Elas desviam de quem nada e se juntam em espiral sob a lua.
- Nascimento (`src/birth.js`, 52 s): quem carrega os filhotes é o pai. Ele se curva até a bolsa abrir e solta 300, em sete empurrões. Se ninguém o chamou, espera alguém chegar perto.
- A carpa vira dragão (`src/dragon.js`, céu em `src/aloft.js`): lenda japonesa. Uma coluna de água sai do mar, a koi sobe em volta dela e um raio a atinge. Escamas de ouro cobrem o corpo, o dragão cresce de dentro desse ouro, o ouro quebra da cabeça à cauda, ele ruge e voa. O visitante guia o voo com o olhar. Quem mergulha vê a volta: o ouro corre da cauda à cabeça, o corpo encolhe, o ouro estoura e a koi sai de dentro; bolhas cobrem a troca para o peixe que a pessoa usava. Também acontece quando a koi salta.
- Dragão: herda a koi (escamas de madrepérola com borda de ouro, manchas vermelhas), e o rosto é a parte mais trabalhada. Cabeça, pata e cauda são esculturas (`tools/dragon.js`, `src/dragon.bin`, 313 KB, baixadas só quando a cena é chamada); o corpo é tecido no shader ao longo do caminho por onde ele passou. Enquanto a lente está acima do mar, nada debaixo dele é desenhado; por isso o voo custa menos que o recife.
- Filhotes: cinco tartaruguinhas nadam atrás da tartaruga e um filhote acompanha a baleia (`createBrood` e `createCalf` em `src/animals.js`). São as esculturas dos pais com menos triângulos e outras proporções (`coarse` em `src/sculpt.js`).
- Traços, brilhos, faíscas, nuvens e coroas de água de todos vêm de `src/glints.js`, e só a placa de vídeo os move.
- O módulo de cada espetáculo só é buscado quando alguém o chama ou chega perto, e fora da hora dele nada fica na cena. A abertura baixa 19 KB a mais que a versão publicada antes (`06ee1e6`), por causa dos avisos, dos chamarizes e das pinturas novas do mar.
- Peso, em ms por quadro, na Radeon integrada, em 1280×720 e no nível 3. Recife parado contra a versão publicada antes: entrada de 13,2 para 12,5, jardim de 13,7 para 12,8, fundo de 11,5 para 10,2, templo de 10,0 para 8,3.

| Espetáculo | Média, antes e depois | Pior segundo, antes e depois |
|---|---|---|
| Briga | 11,2 e 9,3 | 15,4 e 14,4 |
| Vulcão | 12,2 e 9,9 | 13,6 e 11,3 |
| Desova | 11,9 e 9,4 | 15,3 e 13,5 |
| Nascimento | 13,7 e 12,2 | 14,6 e 13,8 |
| Carona | 11,3 e 10,2 | 14,6 e 13,9 |
| Dragão | 9,4 e 7,8 | 12,7 e 10,9 |

- Acima de 14,5 ms o site desce um nível. Antes, quatro dos seis passavam disso no pior segundo; agora, nenhum.
- Mar (`src/sea.js`): as ondas vêm prontas de uma textura de três dimensões, com uma leitura no lugar de várias contas. Há uma pintura para a lente debaixo da água e outra para a lente acima (`look`), e a placa só monta o que cada uma usa.
- Areia (`src/ground.js`): o segundo olhar, as pedrinhas e a grama só são calculados onde existem. A largura dos contornos é medida fora do desvio, porque um `if` com `fwidth` dentro o Direct3D desfaz.
- Último passo (`join` em `src/light.js`): sem sol, não procura os feixes. Nuvens de areia, tinta e espuma (`puffs` em `src/glints.js`): cada quadrado encolhe até o que nele pode aparecer.
- Forma antes da tinta (`shapeFirst` em `src/gouache.js`): templo, baleia, lula e o peixe de quem visita têm a forma desenhada antes, sem cor, e o lado de trás deles nunca é pintado. Só vale para peça única, grande e dobrada sobre si.
- Ela vem depois das plantas próximas, de propósito. Uma Radeon integrada que descansou entre dois quadros põe alguns dos primeiros pontos no lugar errado, e onde forma e tinta não concordam sobra um buraco preto. Desenhada primeiro, falhava em 4% das imagens da briga e em 25% das do jardim, onde foi tentada em corais; depois das plantas, em nenhuma de 900. A forma também só aparece se a tinta já estiver pronta, senão a entrada do site mostraria silhuetas. Um teste cobra as duas coisas.
- Tentado e desfeito: forma antes em toda planta ou só nos corais mais dobrados, terceira versão mais leve das plantas distantes, menos nitidez na areia de longe, outra ordem de pintura. Nenhum passou de 1% sem enfeiar ou falhar.
- Para medir: a primeira coisa desenhada na cena sempre parece custar de 0,5 a 0,9 ms que não são dela. Vale tirar a coisa e medir a imagem inteira.
- Um `discard` no pintor custa caro mesmo quando nada recorta: tirou da placa o teste de profundidade antecipado e custava 3 ms por imagem no close do dragão. A casca de ouro se esconde dentro da koi em vez de ser recortada.

## "Ver projetos", um mergulho

- Rolar a página desce entre dois paredões, da superfície clara até a areia, onde só as águas-vivas iluminam. Ao lado de cada projeto gira a peça dele no recife: coração, polvo, compressor, planetas, apartamento. O Aka nada em volta dela, e em água livre segue o mouse ou o dedo. No fundo, um baú se abre ao lado dos contatos.
- O texto é a página de sempre e aparece na hora. A cena (`src/descent.js`) entra por trás depois, em cerca de 2,5 s, feita em pedaços curtos (`breathe`) para a rolagem não travar: com o processador quatro vezes mais lento, a pior trava fica em 0,16 s.
- Aparência em `src/dive.css`, só nestas duas páginas: cartões de um lado e de outro no computador; no celular, largura toda e água aberta em cima de cada cartão para a peça. Impressa, sem JavaScript, sem placa de vídeo ou com movimento reduzido, a página é a de antes.
- Paredões, areia e plantas em `src/canyon.js`. `STOPS` diz a que altura a lente para em cada parte da página e o que fica ao lado; `room` não deixa planta crescer na frente de uma peça. Projeto novo em `src/content.js` pede uma parada em `STOPS` e uma peça em `src/descent.js`; um teste cobra.
- O que um cartão esconde não é pintado (`cover`): um retângulo de água lisa fica na frente da lente, no lugar do cartão. Na Radeon integrada, em 1440×900 e com a tela inteira pintada, cada parada caiu de 13 ou 14 ms para 9 a 11; o fundo, sem cartão, custa 14,5.
- Se nem o nível mais leve passa de dez quadros por segundo, ou se a placa perde a cena, a cena sai e fica o degradê.
- O polvo saiu de `src/animals.js` para `src/octopus.js`, com a escultura em `src/octopus.bin`, para a página não baixar os outros bichos.
- "Ver projetos" na abertura, "Ver tudo" dentro da água e a tecla V levam a esta mesma página. "Nadar no recife 3D" devolve quem veio do recife ao ponto da água onde estava, porque o navegador guarda a página anterior; quem chegou por outro caminho começa pela abertura.
