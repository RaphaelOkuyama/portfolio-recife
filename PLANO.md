# Portfólio subaquático: direção e plano

## Conceito
Prancha de naturalista viva: guache que se move, luz em 3 tons, grão de papel, silhuetas grandes.
O visitante é sempre um grama-brasileiro. Não há escolha de cor.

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

Água: rasa `#3FB8A6`, média `#12707A`, funda `#0B2A45`. Plâncton, trilha e rastro: `#B9F5D0`.
O amarelo vivo e o roxo são reservados ao peixe.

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

Etapas 1 a 7 construídas. `?tempestade` no endereço chama a tempestade na hora. `?hora=21.5` no endereço mostra outra hora do dia; `?qualidade=0` (melhor) a `3` (mais leve) fixa um nível.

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
| Baú secreto, atrás do nome | Significado de Okuyama, começo como padeiro, controle da hora do mar |

Chaves: sob o arco a oeste, dentro da proa quebrada, no alto do mastro.

## Qualidade automática
Celulares e máquinas fracas começam no nível 1. Se os quadros ficam lentos, o site desce um nível; quando voltam a
ficar rápidos, sobe. Muda nitidez, alcance das plantas, partículas, peixes e o halo (só nos níveis 0 e 1). As cores e o traço não mudam.

## Técnicas gráficas
| Técnica | Situação |
|---|---|
| Displacement | Já havia: o relevo da areia e das rochas é geometria deslocada |
| Alpha masking | Já havia: corais em leque |
| Texturas procedurais | Já havia: todos os materiais |
| Sistema de partículas | Já havia: plâncton, bolhas, rastro |
| Luz volumétrica | Já havia, em versão leve: feixes de sol pintados |
| Sombras suaves | Adicionada: sombra do recife, do navio e do nome, calculada uma vez ao abrir |
| Oclusão de ambiente | Adicionada: escurecimento no pé dos objetos, calculado uma vez ao abrir |
| Emissive + bloom | Adicionada: halo em lanternas, plâncton, gruta, nome e chaves |
| Reflexo planar | Fora: desenharia a cena duas vezes, e de baixo d'água a superfície quase não é vista |
| Flow map | Fora: a correnteza já é desenhada por pinceladas que seguem a curva |

## Publicação

- Abertura com nome, cargo e "Ver projetos", para quem tem pressa.
- Versão em inglês em `/en/`. Todo texto fica lado a lado no código, `t('português', 'inglês')`, e o `lang` da página escolhe.
- Prévia do link em `public/previa.jpg` e `public/preview.jpg`, feitas com a própria cena.
- Currículos em `public/curriculo.pdf` e `public/resume.pdf`. Para trocar, basta substituir os arquivos.
- Visitas contadas pelo Vercel Web Analytics, sem cookies. Cada painel conta como uma página, por exemplo `/projeto/dungeon`.
- O endereço do site está escrito em `index.html`, `en/index.html` e `README.md`. Se mudar, troque nos três.

## Mar e paisagem, segunda demão

- Ruído lido de uma textura pequena, em vez de calculado várias vezes por pixel. Foi o que pagou o resto.
- Superfície com três trens de ondas, faces iluminadas, espuma nas cristas e o sol quebrado em lascas. Por baixo, uma janela redonda de céu.
- Nuvens em duas camadas, recifes ao longe em recorte, luz que clareia a água na direção do sol e um traço de luz no contorno de rochas, plantas e animais.
- Medido em 1920×945, qualidade máxima, por quadro (antes e depois): abertura 1,8 e 1,6 ms; recife 4,3 e 2,7 ms; navio 2,9 e 2,1 ms; nome 1,8 e 1,4 ms.

## Habilidades, atalhos e passeio mais longo

- "Ver tudo" ganhou atalhos no topo (Projetos, Habilidades, Sobre mim, Contatos e currículo) e a seção Habilidades, tirada do currículo.
- No recife, as habilidades ficam numa garrafa a oeste, no caminho da gruta.
- O passeio da tartaruga foi de 190 para 304 unidades e de 5 para 10 falas: três arcos, a correnteza, as garrafas e a volta por trás do navio.

## Recife maior, mapa novo e cards no celular

- Tudo cresceu por um fator (`WIDE`, 1,3): área 70% maior. Pedras, navio, gruta e nome mantêm o tamanho. Pedras não se encostam e corais grandes têm lugar próprio.
- O mapa virou uma escotilha redonda que segue o Aka. Tocar nela ou apertar C abre o recife inteiro, numerado, com a lista dos lugares e o que já foi visitado.
- No celular, o botão Fechar flutuava ao lado do card e encolhia a imagem. Agora tem linha própria e só o conteúdo rola.

## Bichos novos e preloader

- `src/fauna.js`: 24 espécies fixas, mais golfinhos (nadam ao lado do Aka por uns segundos) e tubarão-baleia (atravessa de vez em quando). Todas usam um shader só e se movem na placa de vídeo. Longe ou fora da vista, não são desenhadas.
- Custo medido em 1280×760, na melhor qualidade: de 0,14 a 0,22 ms a mais por quadro.
- A baleia canta quando passa, com o som ligado.
- Preloader: a tela enche de água conforme as etapas reais do carregamento, com o Aka na crista. Some sozinho se o código falhar. As imagens dos cards são baixadas logo depois.
- Quando o Aka salta, os 4 golfinhos saltam junto, cada um com respingo próprio. Se estavam longe, sobem por baixo da água, fora da vista.

## Projetos com arquitetura, modo foto, noite viva e segredos

- Cada card ganhou "Como funciona" (campo `flow` em `src/content.js`: uma linha por etapa, caixas lado a lado trabalham juntas) e "Ver em movimento", uma gravação curta e sem som em `public/work/*.mp4`, baixada só ao clicar.
- Desenhos tirados dos READMEs públicos e dos textos do site. A gravação da IMACARDIOS mostra só a página pública, sem nomes de médicos.
- Antes de abrir um card, a câmera enquadra o lugar por 0,6 s. Apertar E de novo pula. Com movimento reduzido, abre na hora.
- Modo foto (`src/photo.js`, botão "Foto" ou tecla F): mar parado, câmera livre em volta do Aka, imagem salva com nome e endereço. O endereço também está escrito ali: se mudar, troque.
- Som: um filtro corta os agudos conforme a profundidade (`muffle` em `src/sound.js`).
- Noite: corais, algas, rochas, areia e bichos brilham; peixes de recife se recolhem perto dos corais e se mexem menos. Para ver, `?hora=22`.
- Segredos (`src/secrets.js`): ostra com pérola a leste do navio, estátua meio enterrada a oeste da entrada, 奥山 em corais a oeste do nome. Sem contador nem prêmio.
- Estação de limpeza (`src/fauna.js`): camarões e bodiões limpam uma garoupa, que fecha a boca se o Aka chega perto demais.
- Custo medido em 1280×760, na melhor qualidade: cerca de 4% a mais por quadro (de 1,56 para 1,63 ms no recife).

## Recife mais bonito e mais leve

- Beleza: colônias da mesma espécie em cores diferentes (`kin` em `src/reef.js`), base escura entre os galhos, sol atravessando folhas finas, corais-mesa com dois andares e anéis, areia sem manchas fortes e com marcas de onda, teia de luz com borda quente e fria. Três novidades: coral-nuvem, coral-pilar e pedrinhas.
- Leveza: a teia de luz é pintada uma vez por quadro numa textura (`createWeb` em `src/light.js`), corais a mais de 40 unidades usam malha leve (`far`, tamanho do cubo que junta vértices), areia e fundo são desenhados por último, cores fixas ficam escritas no shader (`fixed`), e a lista de plantas à vista só é refeita quando a câmera se move.
- Medido girando a câmera, melhor qualidade, por quadro, antes e depois. 1280×760: recife 1,57 e 1,43 ms; aberto 1,43 e 1,22; navio 1,35 e 1,11; nome 0,88 e 0,58. 2560×1440: 3,4 e 3,0; 3,1 e 2,5; 3,1 e 2,4; 2,0 e 1,5.

## Nado, vazios e saída do recife

- Nado: em `src/fauna.js` a onda do corpo ia da cauda para a cabeça em quase todos. Agora vai da cabeça para a cauda, e um teste confere isso. Golfinhos e tubarões com peitorais firmes, peixe-leão e baiacu remam com as nadadeiras, peixe-lua rema com as duas altas, peixe-voador plana, lula pulsa.
- Vazios: 13 montes novos perto da borda e da entrada (`outer` em `src/world.js`) e plantio que procura o ponto mais vazio (`rim` e `deep` em `src/reef.js`). Sem nada por perto, antes e depois: fundo 86% e 16%, entrada 27% e 0%, recife 20% e 4%.
- Fundo (`src/deep.js`): templo com tridente de pedra, chaminés quentes com vermes-tubo, ossada de baleia, corais-lanterna e esponjas de vidro que brilham também de dia. O nome, os baús e 奥山 ficam livres.
- Saída (`src/escape.js`): não há mais parede. A água escurece perto da borda. Nas laterais e na entrada, um peixe gigante engole o Aka e o cospe de volta; atrás do nome, Poseidon bate o tridente e um redemoinho o leva para casa. Da segunda vez é mais curto. Com movimento reduzido, a tela só escurece e clareia.
- História sem texto: Poseidon tem o rosto da estátua da entrada, o templo é do mesmo mármore e o tridente do altar é o dele. Não explicar isso no site.
- Custo por quadro em 1280×760, melhor qualidade, antes e depois: recife 1,34 e 1,41 ms; aberto 1,16 e 1,28; navio 1,04 e 1,23; nome 0,57 e 0,79.

## Poseidon e o peixe gigante, esculpidos de novo

- Base: fotos do Netuno de Florença, do bronze de Artemísio e de garoupas (mero e garoupa-de-nassau) no Wikimedia Commons. Só para olhar; nenhum arquivo foi baixado ou usado.
- Formas: `tools/sculpt.js` funde sólidos macios numa superfície só e grava `src/sculpt.bin` (1,4 MB) com a sombra das dobras em cada ponto. Para mudar uma forma, editar e rodar `npm run sculpt`. Ele chega depois que o recife abre; até lá, ou se não carregar, falta o rosto da estátua e a saída é só o escurecer.
- Poseidon: corpo largo e cheio, sem costelas à mostra; ombreiras em concha, braçadeiras e cinto de bronze, corrente de pérolas, manto azul e tridente. A estátua da entrada usa a mesma cabeça.
- Peixe: um tamboril abissal gigante (trocou o mero), com dentes de agulha, olhos leitosos, chifres, nadadeiras rasgadas, uma fileira de luzes no flanco e a isca na ponta da vara.
- Cena da isca, 10 s na primeira vez e 6 na segunda: o mar escurece (`uMurk`), uma luz pisca longe (menos de uma vez por segundo, por segurança), o Aka se aproxima, a luz mostra os dentes, apaga, e vem o bote. Depois ele é cuspido no recife. A luz (`uLure`) ilumina de verdade tudo o que está perto. Com movimento reduzido, só o escurecer.
- Corpo sólido: `src/passage.js` faz um mapa de altura de tudo que é sólido e procura um caminho só por água livre. O corpo do peixe curva por esse caminho. Poseidon sobe de um abismo atrás da borda do fundo. Um teste confere, em 49 saídas ao redor da baía, que nenhum dos dois entra no chão ou em algo sólido. O visitante também não atravessa o peixe. Algas moles e outros animais não contam.

## Otimização geral

- Abertura: `src/sculpt.bin` não segura mais a entrada. O recife abre e as esculturas chegam depois, uma por quadro (`arm` em `src/secrets.js` e `src/escape.js`). O rosto da estátua só aparece com o shader pronto; sem isso havia um engasgo de 145 ms, agora são 11.
- Sombra (`createShade` em `src/light.js`): a primeira chamada fotografa o recife; as seguintes só somam o que chegou, porque nessa altura a lista tem só as plantas à vista.
- Visitas seguintes: `vercel.json` guarda `/assets` por um ano (o nome do arquivo muda quando o conteúdo muda) e `/work` por um dia. Ao trocar uma imagem em `/work` mantendo o nome, quem já visitou pode ver a antiga por alguns dias.
- `vite.config.js` avisa o navegador logo no HTML sobre o recife e as duas letras da primeira tela.
- Quadro: os valores comuns do mar vão num bloco só por imagem (`block` e `wired` em `src/gouache.js`), em vez de um envio por material. Todo material que usa `common` precisa de `...wired`. Luzes de lanterna, água-viva e do Aka só são calculadas onde alcançam.
- Imagem conferida por comparação de pixels com a versão anterior, sete lugares, dia e noite: iguais, fora as bolhas, que são sorteadas.
- Placa de vídeo em 2560×1520, melhor qualidade, antes e depois: recife 2,56 e 2,44 ms; aberto 2,70 e 2,53; navio 2,69 e 2,56; nome 1,73 e 1,64. O que resta é a pintura de cada ponto; cortar mais mudaria a imagem.

## Links por projeto, menu do celular e animais com mais detalhe

- Endereço por projeto: `/#imacardios`, `/#dungeon`, `/#predictiq`, `/#aether`, `/#apartamento` (também em `/en/`). Abre o cartão direto. Todo painel é um passo no histórico, então o botão voltar fecha (`remember` em `src/panels.js`). Sem WebGL, o link rola até o projeto.
- Visitas: o script da Vercel não conta mais sozinho (`disableAutoTrack`), para a troca de endereço não contar em dobro. Quem conta é `visit`.
- Mouse: só é preso quando o mergulho termina (`arrive` em `src/main.js`). Na abertura fica sempre à vista.
- Celular em pé: "Ver tudo" e "Mais"; som, foto e idioma ficam dentro de "Mais". Na abertura tudo continua à vista.
- Tartaruga: casco alto com quilha e aba, ombros e quadris, nadadeiras com o dobro da espessura, placas com tons próprios.
- Peixes: corpo liso, nadadeiras curvas, escamas, guelra, raios, dorso escuro e brilho frio (`FISHY` em `src/gouache.js`), só de perto.
- Corais e rochas: galhos curvos com ponta redonda, folhas onduladas, pólipos de perto, pé frio e ponta quente, cor que muda conforme o canto da baía, pinceladas nas rochas (`DABS`).
- Placa em 2560×1520, melhor qualidade, antes e depois: recife 2,31 e 2,51 ms; aberto 2,53 e 2,43; navio 2,56 e 2,74; nome 1,64 e 1,68.
