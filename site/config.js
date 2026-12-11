/**
 * PotatoWare runtime configuration.
 *
 * Advertising is DISABLED by default and must stay disabled until:
 *  - the Google AdSense account + site are approved,
 *  - a real publisher ID replaces the placeholder below,
 *  - consent management requirements are satisfied for all visitor regions.
 *
 * When adsEnabled flips to true (and a valid client ID is set), the site will:
 *  - load the AdSense script only after the visitor accepts cookies,
 *  - reveal .ad-slot containers (labeled "Advertisement"),
 *  - show the cookie preferences banner.
 */
window.POTATOWARE_CONFIG = {
  adsEnabled: false,          // master feature flag — keep false until approved
  adsenseClient: "",          // e.g. "ca-pub-XXXXXXXXXXXXXXXX" once issued
  analyticsEnabled: false,    // no analytics before privacy review
  contactEmail: "",           // TODO(owner): set the public support address
  releasesRepo: "https://github.com/jesus900000000/PotatoWare-Releases",
};