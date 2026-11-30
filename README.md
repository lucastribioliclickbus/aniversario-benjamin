# 1 aninho do Benjamin

Página de confirmação de presença (RSVP) publicada no GitHub Pages. Site estático, sem build e sem dependências.

## Como funciona

1. O convidado digita o próprio nome, só o dele. Qualquer nome avança, menos os da lista de bloqueio (hoje "Mãe" e "Dona Ormezinda"). Texto com mais de uma pessoa ("e", vírgula, `&`, `+`, `/`) é recusado.
2. A pessoa diz se vai e quantos adultos e crianças. Para cada adulto além dele aparece uma lista de escolha ("Adulto 2", "Adulto 3"…) com os convidados e com "Esposa", "Marido", "Namorada" e "Namorado". Para cada criança aparece um campo de texto ("Criança 1"…) em que se digita qualquer nome, com os convidados como sugestão; cada campo aceita uma criança só. Ninguém pode aparecer duas vezes (nem quem está confirmando), e o envio só sai com todos os campos preenchidos.
3. Ao enviar, a resposta é gravada no Google Forms, que é o único lugar onde as confirmações ficam.

O nome digitado também é comparado com a lista de convidados, para que a pessoa não apareça como opção de acompanhante dela mesma. Essa comparação e a da lista de bloqueio aceitam sobrenome a mais e ignoram acento, maiúsculas, "Dona/Seu/Tia/Tio/Vó" e variações comuns de grafia (letra dobrada, `y`/`i`, `ph`/`f`, `th`/`t`, `h` final). Por isso "Ormezinda", "Vó Ormezinda" e "Mãe Silva" também são barrados.

As listas ficam legíveis no código da página, porque as listas de escolha precisam delas. A checagem roda no navegador e não é controle de acesso.

## Atualizar a lista de convidados

Edite `assets/guest-list.js`: `GUESTS` são os convidados que aparecem nas listas de escolha, `COMPANION_ROLES` são as opções genéricas de acompanhante adulto e `BLOCKED_NAMES` são os nomes que não podem confirmar. A página ordena os nomes sozinha. Faça commit e publique.

## Configuração

`assets/party.js` guarda o endereço `formResponse` do Google Forms e o `entry.*` de cada pergunta. Os `entry.*` aparecem no `FB_PUBLIC_LOAD_DATA_` da página pública do formulário (`.../viewform`).

O Google Form precisa seguir este formato:

- Perguntas Nome, Vai?, Adultos, Crianças, Quem vai junto? e Recado, em qualquer ordem (o `entry.*` é que liga cada uma).
- "Vai?" como "Resposta curta", ou múltipla escolha com as opções exatamente "Sim" e "Não".
- Nenhuma pergunta obrigatória além dessas.
- "Coletar e-mails" desligado e o formulário publicado.

O envio para o Google Forms é `no-cors`: a página não consegue ler a resposta, então um envio recusado pelo Google (pergunta obrigatória a mais, opção com texto diferente, e-mail exigido) não aparece para o convidado e a resposta simplesmente não chega à planilha. Como o Forms é o único destino, depois de qualquer mudança no formulário faça um envio de teste pela página e confira se ele apareceu nas respostas.

## Desenvolvimento

- Testes da lógica: `npm test`
- Servir localmente: `npm run serve` e abrir `http://localhost:8000`
