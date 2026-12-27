// How the events are found and checked: the collector, the reviewer AI and the admin's approval.
function HowWeCheck() {
  return (
    <main className="content">
      <article className="article">
        <h1 className="article__title">Como conferimos os eventos</h1>
        <p className="article__text article__text_lead">
          Todo hackathon que aparece no Hackazuca passou por uma busca automática, por uma
          conferência na página do evento e pela aprovação de uma pessoa.
        </p>

        <h2 className="article__subtitle">Onde procuramos</h2>
        <p className="article__text">
          A cada coleta, uma inteligência artificial pesquisa na web hackathons com inscrições
          abertas para quem está no Brasil: presenciais em cidades brasileiras e online abertos a
          brasileiros. Também entram ideathons, buildathons, game jams e desafios de inovação em
          que as equipes constroem um projeto.
        </p>

        <h2 className="article__subtitle">Como conferimos</h2>
        <p className="article__text">
          Para cada evento encontrado, o Hackazuca abre a página do evento. Uma segunda
          inteligência artificial lê essa página e anota o nome, as datas, o local, quem pode
          participar, a premiação e os temas, sempre copiando o trecho que comprova cada
          informação. Depois, o próprio código confere se esses trechos existem mesmo na página. O
          que não se comprova fica de fora.
        </p>
        <p className="article__text">
          Alguns sites, como o Devpost, não permitem que programas abram suas páginas. Nesses
          casos, a conferência usa os trechos que a própria busca traz.
        </p>

        <h2 className="article__subtitle">Quem aprova</h2>
        <p className="article__text">
          Nenhum evento entra no site sozinho. Todos chegam como pendentes, e uma pessoa lê os
          trechos e o parecer da conferência antes de aprovar ou recusar. Eventos repetidos são
          reconhecidos e não aparecem duas vezes.
        </p>

        <h2 className="article__subtitle">Antes de se inscrever</h2>
        <p className="article__text">
          Datas, regras e prêmios podem mudar depois da nossa conferência. Confirme tudo no site
          do evento, pelo botão “Ver no site do evento”, antes de se inscrever.
        </p>
      </article>
    </main>
  );
}

export default HowWeCheck;
