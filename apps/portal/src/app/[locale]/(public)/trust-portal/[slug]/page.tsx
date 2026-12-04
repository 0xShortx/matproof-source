import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPortalInfo, getPortalFaqs } from '../../lib/trust-api';
import { PortalLanding } from './components/PortalLanding';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const info = await getPortalInfo(slug);
    const title = `${info.organizationName} Trust Center | Matproof`;
    return { title, openGraph: { title }, twitter: { title } };
  } catch {
    return { title: 'Trust Center | Matproof' };
  }
}

export default async function TrustPortalPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  let portalInfo;
  let faqData;

  try {
    [portalInfo, faqData] = await Promise.all([
      getPortalInfo(slug),
      getPortalFaqs(slug).catch(() => ({ faqs: null })),
    ]);
  } catch {
    notFound();
  }

  return (
    <PortalLanding
      slug={slug}
      portalInfo={portalInfo}
      faqs={faqData.faqs}
    />
  );
}
