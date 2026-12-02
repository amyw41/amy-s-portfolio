/**
 * All user-facing copy lives here, nested per-locale so a `zh` key can be
 * added later without touching any component. Components read
 * `content.en.<section>.<key>` (or take the active locale as a prop once
 * the language toggle is wired up).
 */
export const content = {
  en: {
    hero: {
      title: "Amy Wang",
      tagline: "A design engineer who adds whimsy to intuitive products.",
      social: {
        linkedin: { label: "LinkedIn", href: "https://linkedin.com/in/amyw41" },
        gmail: { label: "Email", href: "mailto:amy.wang1@uwaterloo.ca" },
        twitter: { label: "Twitter", href: "https://twitter.com/apriberri" },
      },
      nav: {
        work: "my work",
        about: "about me",
        playground: "playground",
      },
      toggles: {
        projects: "projects",
        favourites: "favourites",
      },
    },
    // Rebrand v2 home page sidebar (components/sections/Home/Sidebar.tsx).
    // Its own block rather than reusing hero.* — hero/ is kept around but
    // no longer rendered on home, and these labels deliberately differ
    // ("play" not "playground"). Social hrefs aren't repeated here:
    // Sidebar.tsx reads them from footer.links below.
    sidebar: {
      // The intro is one paragraph: the name, then this sentence.
      name: "Amy Wang",
      intro: "is a designer who builds as the user. She adds charm to intuitive experiences and loves to overthink tiny interactions!",
      // Accessible names for the icon-only links row under the intro.
      social: {
        label: "Social links",
        twitter: "X / Twitter",
        linkedin: "LinkedIn",
        email: "Email",
      },
      // The caption at the bottom of the sidebar (Amy, 2026-12-02; replaced
      // the Experience dropdown): text, with each company a link to its site
      // (new tab). Non-breaking spaces keep each name on one line.
      caption: [
        "Most recently designing at ",
        { label: "Magic Hour AI (YC W24)", href: "https://magichour.ai" },
        ", ",
        { label: "UW Flow", href: "https://uwflow.com" },
        ", and ",
        { label: "UW Blueprint", href: "https://uwblueprint.org/" },
        "! & seeking F26 opportunities",
      ],
      experience: {
        heading: "Experience",
        // Each company name links to its site (opens in a new tab). The
        // full list is on the About page.
        items: [
          { role: "Design", company: "Magic Hour AI (YC W24)", href: "https://magichour.ai" },
          { role: "Design", company: "UW Flow", href: "https://uwflow.com" },
          { role: "Engineering", company: "Waterloo", href: "https://uwaterloo.ca/future-students/programs/management-engineering" },
        ],
      },
      // The menu's groups, top to bottom: Experience (above), Works (the
      // case studies), then Extra (About Me, Play).
      nav: {
        works: "Projects",
        extra: "More",
        about: "About Me",
        play: "Play",
      },
      extras: "Extras",
      modes: {
        label: "view",
        jar: "jar",
        work: "work",
        // Mobile's tap cues (desktop scrolls, with no hint): on the jar the
        // down one reads `work` above; on the work grid, this one.
        toWorkLabel: "Show the work",
        toJar: "jar",
        toJarLabel: "Back to the jar",
        // The doodle beside the jar on desktop (also a shortcut to the work).
        scrollHint: "scroll down!",
        // The doodle at the bottom of the work list (goes back to the jar).
        jumpToJar: "jump to jar",
      },
      // Work-mode stage heading — the grid itself arrives in step 4.
      workHeading: "What's inside?",
    },
    // Separate from hero.nav above on purpose — same three destinations,
    // deliberately shorter labels ("work" not "my work", "about" not
    // "about me") to fit the taskbar's smaller pill. Not derived from one
    // shared string set so the two can keep reading right for their very
    // different contexts (large hero column vs. compact floating pill).
    taskbar: {
      work: "work",
      about: "about",
      playground: "playground",
    },
    projects: {
      heading: "What's inside?",
      filters: {
        work: "work",
        personal: "personal project",
        hackathon: "hackathon",
      },
      extras: {
        title: "Extras",
        description: "A few more things worth a look.",
        modalTitle: "Extras",
        galleryPlaceholder: "Gallery — coming soon.",
        closeLabel: "Close",
      },
    },
    footer: {
      links: {
        linkedin: { label: "Linkedin", href: "https://linkedin.com/in/amyw41" },
        email: { label: "Email", href: "mailto:amy.wang1@uwaterloo.ca" },
        twitter: { label: "X / Twitter", href: "https://twitter.com/apriberri" },
      },
      heading: "thank you for dropping by !",
      credit: "Designed + built by Amy (2026)",
      // The new footer (components/ui/FooterStrip): the doodle top right,
      // and the item carousel in the middle.
      backToTop: "back to top",
      backToTopLabel: "Back to the top",
      carouselLabel: "Things from the jar",
      carouselPrev: "Previous item",
      carouselNext: "Next item",
      // Each carousel item's caption, by its jar id; any not listed shows
      // its name in lowercase (lib/whatsInsideItems.ts).
      itemCaptions: {
        skullpanda: "my rainbow dash skullpanda",
      } as Record<string, string>,
    },
    // Bio copy for the About page (components/sections/About/Bio.tsx).
    // Split into pieces instead of 4 flat paragraph strings because 2 of
    // the source paragraphs aren't plain text: the "perfectionist" one
    // wraps a single word in <em>, and the "reach me" one interleaves 3
    // links — both need real JSX from the component, not markup smuggled
    // through a content string. Splitting the surrounding text into named
    // before/after (or bullets) pieces keeps every actual English word in
    // this file (nothing hardcoded in the component) while leaving the
    // markup itself to the component. Social hrefs deliberately aren't
    // repeated here — Bio.tsx reads those straight from footer.links
    // above, one shared source instead of two copies that could drift.
    about: {
      heading: "Hello! I'm Amy",
      paragraphs: {
        intro: "I like pretty things and cool people... so I like design!",
        perfectionist: {
          before:
            "Growing up, my friends called me a perfectionist. I'd say it's a flaw if it wasn't the reason I slave over every one of my creations, waiting for it to look ",
          emphasis: "good",
          after: " enough to post. (And I guess it isn't necessarily SLOW, just tedious...)",
        },
        knownAs: {
          intro: "I'm also known as...",
          bullets: [
            "A dancer! I'm currently re-learning ballet pointe",
            "An overthinker. I'm a big fan of lore (Harry Potter, The Hunger Games, just finished AoT... talk about it with me)",
            "An engineer. I'm studying Management Engineering at Waterloo!",
          ],
        },
        contact: {
          before: "You can reach me on ",
          betweenLinkedinAndX: ", ",
          betweenXAndEmail: ", or by ",
          after: "!",
        },
      },
      // Copy for the About page's third section (components/sections/About/
      // WhatsInside.tsx) — a carousel/gallery of the jar's own physical
      // "favourite" items (lib/whatsInsideItems.ts). `heading` is the exact
      // same "what's inside?" string as projects.heading above (the
      // homepage section this one mirrors), kept as its own literal rather
      // than a shared reference so the two can't be accidentally coupled by
      // a future edit to either — this page's own key, separate from that
      // one. Toggle labels follow playground.toggles' own "<mode> view"
      // naming convention below.
      whatsInside: {
        heading: "what's inside my jar?",
        toggles: {
          carousel: "carousel view",
          gallery: "gallery view",
        },
      },
    },
    playground: {
      title: "what's on my plate?",
      caption: "click into the plate to see more!",
      toggles: {
        plate: "plate view",
        collage: "collage view",
      },
      // The section under the plates with every extra (lib/extras.ts) —
      // posters, logos, little sites. /extras redirects here.
      extrasHeading: "little design things",
    },
  },
} as const;

export type Locale = keyof typeof content;
