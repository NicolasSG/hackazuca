import { Link, useSearchParams } from "react-router";
import ReviewItem from "../ReviewItem/ReviewItem";
import Message from "../Message/Message";
import { PATHS, REVIEW_TABS } from "../../utils/config";
import { getReviewTab } from "../../utils/review";

// The review page (admins only). The collector saves every event it finds as pending; here the
// admin reads what the reviewer AI found, fixes what is wrong and approves or rejects. One tab
// per status, kept in the address (?status=), so a tab can be reloaded or linked. App loads the
// open tab's list and saves each decision.
function Admin({
  reviewList, isLoading, error, onRetry, onReview,
}) {
  const [searchParams] = useSearchParams();
  const tab = getReviewTab(searchParams);

  let content;
  if (isLoading) {
    content = <Message text="Carregando os eventos…" />;
  } else if (error) {
    content = <Message text={error} isError onRetry={onRetry} />;
  } else if (reviewList.length === 0) {
    content = <Message text={tab.empty} />;
  } else {
    const [singularText, pluralText] = tab.count;
    content = (
      <>
        <p className="admin__count" aria-live="polite">
          {`${reviewList.length} ${reviewList.length === 1 ? singularText : pluralText}.`}
        </p>
        <ul className="admin__list">
          {reviewList.map((hackathon) => (
            <li className="admin__item" key={hackathon._id}>
              <ReviewItem hackathon={hackathon} onReview={onReview} />
            </li>
          ))}
        </ul>
      </>
    );
  }

  return (
    <main className="content">
      <section className="admin" aria-labelledby="admin-title" aria-busy={isLoading}>
        <h1 className="admin__title" id="admin-title">Revisão dos eventos</h1>
        <p className="admin__intro">
          A coleta grava cada evento como pendente. Confira o que a IA revisora encontrou, corrija o
          que estiver errado e aprove só o que estiver certo: só os aprovados aparecem no site.
        </p>
        <nav className="admin__tabs" aria-label="Eventos por situação">
          {REVIEW_TABS.map((item) => (
            <Link
              key={item.status}
              to={`${PATHS.admin}?status=${item.status}`}
              className={`admin__tab${item.status === tab.status ? " admin__tab_active" : ""}`}
              aria-current={item.status === tab.status ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        {content}
      </section>
    </main>
  );
}

export default Admin;
