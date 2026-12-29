# Portfólio subaquático

Portfólio de Raphael Okuyama, desenvolvedor full-stack. O visitante é Aka, um peixe, e nada por um recife em 3D onde cada lugar guarda um projeto. Aka começa como grama-brasileiro e pode virar outros cinco peixes, um axolote rosa ou um filhote de tubarão, que come os peixes dos cardumes e devolve todos vivos num arroto.

**[Mergulhar](https://portfolio-recife.vercel.app)** · **[In English](https://portfolio-recife.vercel.app/en/)**

![Aka nadando sobre o recife](public/previa.jpg)

- Tudo é gerado em código: animais, corais, navio e texturas. Nenhum modelo 3D foi baixado.
- Three.js e JavaScript, sem framework e sem biblioteca de física.
- A qualidade se ajusta sozinha à velocidade do aparelho, e "reduzir movimento" é respeitado.
- Relevo do chão, grama, luz dentro da água e brilho noturno são calculados pela placa de vídeo.
- Seis espetáculos, cada um acordado de um jeito: espiar dentro do vulcão (erupção), encostar nos tentáculos que saem da areia (cachalote contra lula gigante), chegar perto da baleia e apertar E (carona nas costas dela), encostar na pérola do jardim (a noite em que os corais desovam), ficar parado perto do leque vermelho (nascem cavalos-marinhos) e saltar da água como carpa (ela vira dragão).
- Quem não quer nadar lê tudo em [Ver projetos](https://portfolio-recife.vercel.app/projetos/): rolar a página desce da superfície ao fundo do mar, e cada projeto tem sua peça do recife. Ela abre mesmo sem 3D e sem JavaScript.

## Rodar

```sh
npm install
npm run dev
npm test
npm run test:browser   # monta o site e mergulha nele num Chrome de verdade
npm run sculpt   # refaz as esculturas (src/*.bin) depois de mudar uma forma em tools/
```

Os textos ficam em `src/content.js`, em português e inglês. A direção visual e as etapas estão em [PLANO.md](PLANO.md).
