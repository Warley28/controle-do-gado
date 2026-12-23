# Controle do Gado

Aplicativo para celular Android que controla cobertura, prenhez e parto do rebanho. Funciona sem internet e guarda tudo no próprio aparelho.

**Abrir:** https://warley28.github.io/controle-do-gado/

## Instalar no celular
1. Abra o link no Chrome, com internet (só na primeira vez), e espere o aviso **Já pode usar sem internet**.
2. Toque em **Instalar no celular**, ou no menu ⋮ do Chrome e em **Adicionar à tela inicial**.
3. Para falar sem internet, baixe o português no teclado: Configurações do Gboard, Digitação por voz, Reconhecimento de fala off-line.

## Bom saber
- Os dados ficam só naquele celular. Faça backup em **Ajustes e backup**.
- Limpar os dados do Chrome apaga o rebanho. A cópia de segurança recupera tudo.

## Para quem mexe no código
HTML, CSS e JavaScript puros, sem instalação. As regras ficam em `regras.js`. Testes: `node --test testes/*.js`.
Ao publicar uma mudança, aumente a `VERSAO` em `sw.js`.
