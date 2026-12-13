import { timingSafeEqual } from "node:crypto";

import { eveChannel } from "eve/channels/eve";

import {
  extractBearerToken,
  localDev,
  withAuthChallenges,
  type AuthFn,
} from "eve/channels/auth";

const examPilotAuth: AuthFn<Request> = withAuthChallenges(
  (request) => {
    const expectedToken = process.env.EXAM_PILOT_AUTH_TOKEN;

    if (!expectedToken || expectedToken.length < 32) {
      return null;
    }

    const suppliedToken = extractBearerToken(
      request.headers.get("authorization"),
    );

    if (!suppliedToken) {
      return null;
    }

    const expected = Buffer.from(expectedToken, "utf8");
    const supplied = Buffer.from(suppliedToken, "utf8");

    if (expected.length !== supplied.length) {
      return null;
    }

    if (!timingSafeEqual(expected, supplied)) {
      return null;
    }

    return {
      attributes: {
        application: "exam-pilot",
        authenticationMethod: "bearer-token",
      },
      authenticator: "exam-pilot-local",
      principalId: "exam-pilot-local-user",
      principalType: "user",
    };
  },
  [{ scheme: "Bearer" }],
);

export default eveChannel({
  auth: [
    examPilotAuth,
    localDev(),
  ],
});