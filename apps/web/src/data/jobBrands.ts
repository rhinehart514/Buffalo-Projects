interface BuffaloNowImage {
  readonly localPath: string;
  readonly alt: string;
  readonly sourceUrl: string;
}

export const VERIFIED_JOB_BRAND_BY_EMPLOYER: ReadonlyMap<
  string,
  { marker: BuffaloNowImage; image: BuffaloNowImage }
> = new Map([
  [
    "Tapecon",
    {
      marker: {
        localPath: "/jobs/brands/tapecon-mark.png",
        alt: "Tapecon mark",
        sourceUrl: "https://www.tapecon.com/",
      },
      image: {
        localPath: "/jobs/brands/tapecon.png",
        alt: "Tapecon logo",
        sourceUrl: "https://www.tapecon.com/",
      },
    },
  ],
  [
    "Odoo",
    {
      marker: {
        localPath: "/jobs/brands/odoo-mark.png",
        alt: "Odoo mark",
        sourceUrl: "https://www.odoo.com/page/brand-assets",
      },
      image: {
        localPath: "/jobs/brands/odoo.png",
        alt: "Odoo logo",
        sourceUrl: "https://www.odoo.com/page/brand-assets",
      },
    },
  ],
]);
