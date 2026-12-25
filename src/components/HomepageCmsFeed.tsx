import React, { useEffect, useState } from 'react';
import { CmsContentFeed } from './CmsContentFeed';

type PublicSiteConfig = {
  homepageContentFeedEnabled?: boolean;
};

/**
 * The homepage updates feed is intentionally off by default.
 * Owners can enable it from Admin → Website Settings.
 */
export const HomepageCmsFeed: React.FC = () => {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/site-config.json', { cache: 'no-store' })
      .then((response) => {
        if (!response.ok) throw new Error('Website configuration unavailable');
        return response.json() as Promise<PublicSiteConfig>;
      })
      .then((config) => {
        if (active) setEnabled(config.homepageContentFeedEnabled === true);
      })
      .catch(() => {
        if (active) setEnabled(false);
      });
    return () => { active = false; };
  }, []);

  if (!enabled) return null;
  return <CmsContentFeed variant="home" />;
};
