import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useSettings } from '@/context/SettingsContext';
import { useMenu } from '@/context/MenuContext';
import { useSeo } from '@/hooks';
import { Eyebrow, PageHead, Reveal } from '@/components/ui';
import { Photo } from '@/components/Photo';
import type { MediaKey } from '@/data/media';

const VALUES = [
  { title: 'Made to order', text: 'Nothing waits under a heat lamp. Your pizza is stretched when you order it.' },
  { title: 'Family recipes', text: 'The sauce and dough recipes are the ones we started with in 2014.' },
  { title: 'Short menus', text: 'A focused list lets us do each pizza properly, every single time.' },
  { title: 'Neighbourhood kitchens', text: 'Each location bakes for the streets around it, so pizzas travel minutes, not miles.' },
];

const CHAPTERS: { img: MediaKey; title: string; text: string }[] = [
  { img: 'fresh-ingredients', title: 'The dough', text: 'Made fresh every day and left to ferment slowly. It is the difference between bread and a cracker.' },
  { img: 'pizza-chef-cheese', title: 'The toppings', text: 'Vine-ripened tomatoes, fresh mozzarella, good olive oil. Simple things, chosen carefully.' },
  { img: 'pizza-hero', title: 'The fire', text: 'A wood-fired oven run very hot, for a crisp base and a blistered, airy crust.' },
];

export default function About() {
  const { branches } = useSettings();
  useSeo('Our story', 'How a one-oven family kitchen became three PizzaHub kitchens across New York.');
  const pizzaCount = useMenu().products.filter((p) => p.category === 'pizzas').length;

  return (
    <>
      <PageHead eyebrow="Our story" title={<>One oven, <em>one rule.</em></>}>
        PizzaHub started as a small family kitchen with a single wood-fired oven and a simple rule: the dough decides when
        the pizza is ready.
      </PageHead>

      <section className="section container about-intro">
        <Reveal className="about-intro__media img-reveal">
          <Photo name="pizza-chef-portrait" alt="Antonio Russo, founder and head chef, in the kitchen" sizes="(max-width: 960px) 100vw, 45vw" />
        </Reveal>
        <div className="about-intro__copy">
          <Eyebrow>Since 2014</Eyebrow>
          <h2 className="display">
            From a small kitchen to <em>the whole city.</em>
          </h2>
          <p className="lede">
            What began as a family kitchen has grown into {branches.length} neighbourhood pizzerias — thanks to the
            people who kept coming back. We still make every dough ball by hand and bake every pizza to order.
          </p>
          <p className="signature">Antonio Russo</p>
          <p className="muted" style={{ fontSize: 'var(--fs-sm)', marginTop: -8 }}>
            Founder &amp; head chef
          </p>
          <dl className="stats">
            <div>
              <dt>Kitchens</dt>
              <dd>{branches.length}</dd>
            </div>
            <div>
              <dt>Pizzas on the menu</dt>
              <dd>{pizzaCount}</dd>
            </div>
            <div>
              <dt>Dough ferment</dt>
              <dd>48h</dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="on-ink section">
        <div className="container">
          <Eyebrow>How we work</Eyebrow>
          <h2 className="display" style={{ marginTop: 16, maxWidth: '16ch' }}>
            Three things we <em>never shortcut.</em>
          </h2>
          <div className="chapters">
            {CHAPTERS.map((c, i) => (
              <Reveal as="article" key={c.title} className="chapter" delay={i * 100}>
                <div className="img-reveal">
                  <Photo name={c.img} alt="" sizes="(max-width: 960px) 100vw, 33vw" />
                </div>
                <span className="chapter__n">0{i + 1}</span>
                <h3>{c.title}</h3>
                <p>{c.text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section container" aria-labelledby="chefs-title">
        <div className="chefs">
          <Reveal as="figure" className="chefs__lead">
            <div className="img-reveal">
              <Photo name="pizza-chef-basil" sizes="(max-width: 960px) 100vw, 55vw" />
            </div>
            <figcaption>
              <strong>Finishing by hand</strong>
              <span className="muted">Basil goes on after the bake</span>
            </figcaption>
          </Reveal>
          <div className="chefs__copy">
            <Eyebrow>Our chefs</Eyebrow>
            <h2 id="chefs-title" className="display">
              The people <em>at the fire.</em>
            </h2>
            <p className="lede">
              Our pizzaioli train at the flagship before they run an oven of their own. Same dough, same hands-on
              method, in every kitchen.
            </p>
          </div>
          <Reveal as="figure" className="chefs__second" delay={120}>
            <div className="img-reveal">
              <Photo name="pizza-chef-oven" sizes="(max-width: 960px) 100vw, 40vw" />
            </div>
            <figcaption>
              <strong>Out of the oven</strong>
              <span className="muted">Every pizza baked to order</span>
            </figcaption>
          </Reveal>
        </div>
      </section>

      <section className="section container" style={{ paddingTop: 0 }}>
        <div className="values">
          {VALUES.map((v, i) => (
            <Reveal key={v.title} className="value" delay={i * 70}>
              <h3>{v.title}</h3>
              <p>{v.text}</p>
            </Reveal>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 56 }}>
          <Link to="/menu" className="btn btn--primary btn--lg">
            See the menu <ArrowRight size={18} className="arrow" />
          </Link>
          <Link to="/locations" className="btn btn--ghost btn--lg">
            Find a kitchen
          </Link>
        </div>
      </section>
    </>
  );
}
