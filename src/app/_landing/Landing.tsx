import { ForYouDemo } from "./ForYouDemo";
import { getI18n } from "~/i18n/server";
import { Actions } from "./Actions";
import { Icon } from "../_components/Icon";

export async function Landing({ categories }: { categories: string[] }) {
  const { t } = await getI18n();
  return (
    <section className="welcome">
      <div>
        <h2 className="text-headline">{t.landing.hero}</h2>
        <p>{t.pages.signIn.home}</p>
        <Actions t={t} inverse />
      </div>
      <div className="welcome-guide">
        {[t.landing.forYou, t.landing.reminders, t.landing.passport].map(
          (feature, i) => (
            <details key={feature.title}>
              <summary>
                <Icon
                  name={i === 0 ? "bookmark" : i === 1 ? "calendar" : "pin"}
                />
                {feature.title}
              </summary>
              <p>{feature.body}</p>
              {i === 0 && <ForYouDemo categories={categories} />}
            </details>
          ),
        )}
      </div>
    </section>
  );
}
