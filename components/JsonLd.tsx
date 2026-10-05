import { emails, phones, site } from "@/lib/site";

export function JsonLd() {
  const data = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: site.legalName,
    url: site.url,
    logo: `${site.url}${site.logo}`,
    email: emails.map((e) => e.label),
    telephone: phones.map((p) => p.display),
    address: {
      "@type": "PostalAddress",
      streetAddress: "22/5, 16th main, Patel Pilla Reddy Road, Hosur Rd, AECS Layout, Singasandra",
      addressLocality: "Bengaluru",
      addressRegion: "Karnataka",
      postalCode: "560068",
      addressCountry: "IN",
    },
    sameAs: [site.social.facebook, site.social.instagram, site.social.linkedin, site.social.x],
  };

  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />
  );
}
