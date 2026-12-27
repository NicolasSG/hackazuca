import Hero from "../Hero/Hero";

// The home page. The filters and the cards fill the two columns in step 4.
function Main() {
  return (
    <main className="content">
      <Hero />
      <section className="catalog" aria-labelledby="catalog-title">
        <h2 className="catalog__title" id="catalog-title">Próximos hackathons</h2>
        <aside className="catalog__filters" aria-label="Filtros" />
        <div className="catalog__list" />
      </section>
    </main>
  );
}

export default Main;
