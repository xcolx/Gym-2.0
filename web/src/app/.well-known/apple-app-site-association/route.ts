// iOS loads it through Apple's CDN, which needs it as JSON at exactly this path, without a redirect.
// - webcredentials: the passwords saved for gym2.app are offered in the app
// - applinks: the links of the emails (VERIFY_EMAIL_ROUTE, RESET_PASSWORD_ROUTE) open the app if it is installed
//   (EmailLink.swift), every other page of gym2.app stays in the browser. Apple's CDN caches the file, so changes
//   reach the devices within about a day.

import { RESET_PASSWORD_ROUTE, VERIFY_EMAIL_ROUTE } from "@/lib/auth/routes";

export const dynamic = "force-static";

const APP_ID = "H487445JPW.com.colinrueegg.Gym2.0";

export function GET() {
  return Response.json({
    applinks: {
      details: [
        {
          appIDs: [APP_ID],
          components: [{ "/": VERIFY_EMAIL_ROUTE }, { "/": RESET_PASSWORD_ROUTE }],
        },
      ],
    },
    webcredentials: {
      apps: [APP_ID],
    },
  });
}
