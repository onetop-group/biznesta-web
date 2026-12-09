import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight } from '@/components/shared/Arrows';
import JournalChrome from '@/components/journal/JournalChrome';
import JournalArticleView from '@/components/journal/JournalArticleView';
import { getPublishedPost, relatedPosts, staticPostSlugs } from '@/lib/journal/posts';
import { plain } from '@/lib/journal/markdown';
import { SITE_NAME, SITE_URL } from '@/lib/site';
import styles from '@/components/journal/JournalArticle.module.css';

/**
 * 저널 글 상세 — /journal/<slug>  (2026-12-09 시안 「시안_글상세_PC / 모바일」)
 *
 * 공개된 글만 열린다. 초안 · 검수 · 예약 · 보관 글은 DB(RLS)가 걸러 404 가 된다.
 * 관리자 미리보기는 /admin/journal/<id>/preview 에서 같은 화면(JournalArticleView)으로 본다.
 */

type Params = { params: Promise<{ slug: string }> };

/* 예약 글이 공개 시각을 지나면 5분 안에 보이도록 */
export const revalidate = 300;

/* 공개된 원고 글은 배포 때 미리 만들어 둔다(바로 열린다). 그 뒤에 공개 시각이 된 예약 글은
   처음 열릴 때 만들어지고, 이후에는 같은 방식으로 5분마다 새로 고친다. */
export async function generateStaticParams() {
  return (await staticPostSlugs()).map((slug) => ({ slug }));
}

const AUTHOR = '비즈네스타 대표 원미희';

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const p = await getPublishedPost(slug);
  if (!p) return { title: 'JOURNAL', robots: { index: false } };
  const description = p.metaDescription ?? p.excerpt ?? undefined;
  const image = p.cover ? [{ url: p.cover.src, width: p.cover.width, height: p.cover.height, alt: p.cover.alt }] : undefined;
  return {
    /* layout 의 템플릿(… — BIZNESTA)을 쓰지 않고 SEO 제목을 그대로 */
    title: { absolute: p.seoTitle ?? `${p.title} — ${SITE_NAME} JOURNAL` },
    description,
    alternates: { canonical: `/journal/${p.slug}` },
    openGraph: {
      type: 'article',
      url: `/journal/${p.slug}`,
      title: p.seoTitle ?? p.title,
      description,
      publishedTime: p.publishedAt ?? undefined,
      modifiedTime: p.updatedAt ?? undefined,
      authors: [AUTHOR],
      images: image ?? [{ url: '/brand/og.jpg', width: 1200, height: 630, alt: 'BIZNESTA' }],
    },
    twitter: {
      card: 'summary_large_image',
      title: p.seoTitle ?? p.title,
      description,
      images: [p.cover?.src ?? '/brand/og.jpg'],
    },
  };
}

export default async function Page({ params }: Params) {
  const { slug } = await params;
  const post = await getPublishedPost(slug);
  if (!post) notFound();
  const related = await relatedPosts(post, 3);

  const abs = (u: string) => (u.startsWith('http') ? u : `${SITE_URL}${u}`);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: post.metaDescription ?? post.excerpt ?? plain(post.body).slice(0, 150),
    datePublished: post.publishedAt ?? undefined,
    dateModified: post.updatedAt ?? post.publishedAt ?? undefined,
    author: { '@type': 'Person', name: '원미희', jobTitle: '비즈네스타 대표' },
    publisher: {
      '@type': 'Organization',
      name: SITE_NAME,
      logo: { '@type': 'ImageObject', url: abs('/brand/icon-192.png') },
    },
    image: post.cover ? [abs(post.cover.src)] : [abs('/brand/og.jpg')],
    mainEntityOfPage: { '@type': 'WebPage', '@id': abs(`/journal/${post.slug}`) },
  };

  return (
    <JournalChrome source={`journal-${post.slug}`}>
      <script
        type="application/ld+json"
        /* JSON 안의 </script> 가 태그를 닫지 못하게 < 를 이스케이프한다 */
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <JournalArticleView post={post} author={AUTHOR} />

      {related.length > 0 && (
        <section className={styles.related} aria-label="관련 글">
          <div className={styles.relatedInner}>
            <p className={styles.relatedEyebrow}>RELATED JOURNAL</p>
            <ul className={styles.relatedList}>
              {related.map((r) => (
                <li key={r.slug}>
                  <Link href={`/journal/${r.slug}`} className={styles.relatedCard}>
                    <span className={styles.relatedShot}>
                      {r.cover && <img src={r.cover.src} alt={r.cover.alt} />}
                    </span>
                    <span className={styles.relatedCat}>{r.category.replace('-', ' ').toUpperCase()}</span>
                    <span className={styles.relatedTitle}>{r.title.split(/\s+—\s+/)[0]}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/journal/all" className={styles.viewAll}>VIEW ALL JOURNAL <ArrowRight /></Link>
          </div>
        </section>
      )}
    </JournalChrome>
  );
}
