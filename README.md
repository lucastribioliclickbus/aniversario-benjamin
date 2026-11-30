# 1 aninho do Benjamin

Página de confirmação de presença (RSVP) publicada no GitHub Pages. Site estático, sem build e sem dependências.

## Como funciona

1. O convidado digita o próprio nome, só o dele. A página confere contra a lista de convidados: nome fora da lista não avança, e um nome parecido com um da lista recebe a sugestão "Você quis dizer …?". Texto com mais de uma pessoa ("e", vírgula, `&`, `+`, `/`) é recusado.
2. Quem está na lista diz se vai e quantos adultos e crianças. Para cada pessoa além dele aparece uma lista de escolha ("Adulto 2", "Criança 1"…) com os convidados; os adultos também podem ser "Esposa", "Marido", "Namorada" ou "Namorado". Ninguém pode ser escolhido duas vezes, e o envio só sai com todas as escolhas feitas.
3. Ao enviar, a resposta é gravada no Google Forms, que é o único lugar onde as confirmações ficam.

A conferência do nome aceita sobrenome a mais, ignora acento, maiúsculas, "Dona/Seu/Tia/Tio/Vó" e variações comuns de grafia (letra dobrada, `y`/`i`, `ph`/`f`, `th`/`t`, `h` final). Como a lista tem quase só primeiros nomes, qualquer sobrenome depois de um nome da lista é aceito.

A lista de convidados fica legível no código da página, porque as listas de escolha e a sugestão de nome precisam dela. A checagem roda no navegador: filtra quem não foi convidado, mas não é controle de acesso.

## Atualizar a lista de convidados

Edite `assets/guest-list.js`: `GUESTS` são os convidados (quem pode confirmar e ser escolhido) e `COMPANION_ROLES` são as opções genéricas de acompanhante adulto. A página ordena os nomes sozinha. Faça commit e publique.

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
