# 1 aninho do Benjamin

Página de confirmação de presença (RSVP) publicada no GitHub Pages. Site estático, sem build e sem dependências.

## Como funciona

1. O convidado digita o nome. A página confere contra a lista de convidados; nome fora da lista não avança.
2. Quem está na lista diz se vai, quantos adultos e crianças, e deixa um recado.
3. Ao enviar, a resposta é gravada no Google Forms, que é o único lugar onde as confirmações ficam.

Os nomes dos convidados não ficam legíveis no código: o repositório guarda só os hashes, em `assets/guest-list.js`. Como o hash é conferido no navegador, porém, quem tiver um dicionário de nomes comuns consegue descobrir parte da lista por tentativa. A conferência aceita sobrenome a mais, ignora acento, maiúsculas, "Dona/Seu/Tia/Tio/Vó" e variações comuns de grafia (letra dobrada, `y`/`i`, `ph`/`f`, `th`/`t`, `h` final).

A checagem roda no navegador. Ela filtra quem não foi convidado, mas não é controle de acesso.

## Atualizar a lista de convidados

1. Edite `convidados.txt` na raiz (um nome por linha; linhas com `#` são ignoradas). O arquivo fica fora do git.
2. Gere os hashes: `npm run guests`
3. Faça commit de `assets/guest-list.js` e publique.

## Configuração

`assets/party.js` guarda o endereço `formResponse` do Google Forms e o `entry.*` de cada pergunta. Os `entry.*` aparecem no `FB_PUBLIC_LOAD_DATA_` da página pública do formulário (`.../viewform`).

O Google Form precisa seguir este formato:

- Perguntas Nome, Vai?, Adultos, Crianças e Recado, em qualquer ordem (o `entry.*` é que liga cada uma).
- "Vai?" como "Resposta curta", ou múltipla escolha com as opções exatamente "Sim" e "Não".
- Nenhuma pergunta obrigatória além dessas.
- "Coletar e-mails" desligado e o formulário publicado.

O envio para o Google Forms é `no-cors`: a página não consegue ler a resposta, então um envio recusado pelo Google (pergunta obrigatória a mais, opção com texto diferente, e-mail exigido) não aparece para o convidado e a resposta simplesmente não chega à planilha. Como o Forms é o único destino, depois de qualquer mudança no formulário faça um envio de teste pela página e confira se ele apareceu nas respostas.

## Desenvolvimento

- Testes da lógica: `npm test`
- Servir localmente: `npm run serve` e abrir `http://localhost:8000`
