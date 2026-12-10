/**
 * Tests for task #457 — enrolment consent wording distinguishes
 * "agree" (Terms of Use, Community Code) from "acknowledge" (Privacy Statement).
 */
import { render, screen } from "@testing-library/react-native";
import EnrolmentScreen from "@/features/auth/screens/enrolment-screen";

const AGREE_TO_OUR_RE = /agree to our/u;
const AND_ACKNOWLEDGE_OUR_RE = /, and acknowledge our/u;

jest.mock("expo-router", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
}));

jest.mock("@/shared/auth-client", () => ({
  authClient: {
    emailOtp: { sendVerificationOtp: jest.fn() },
    signIn: { emailOtp: jest.fn() },
  },
}));

jest.mock("@/shared/trpc", () => ({
  queryClient: { refetchQueries: jest.fn() },
}));

describe("#457 — enrolment consent wording", () => {
  it("renders one consent sentence: agree to Terms of Use and Community Code, acknowledge Privacy Statement", () => {
    render(<EnrolmentScreen />);

    // Full composed sentence locks the agree-vs-acknowledge distinction so neither
    // verb can drift onto the wrong document.
    expect(
      screen.getByText(
        "By joining you agree to our Terms of Use and Community Code, and acknowledge our Privacy Statement."
      )
    ).toBeTruthy();
  });

  it("uses 'agree to' for the contractual documents", () => {
    render(<EnrolmentScreen />);
    expect(screen.getByText(AGREE_TO_OUR_RE)).toBeTruthy();
  });

  it("uses 'acknowledge' only for the Privacy Statement", () => {
    render(<EnrolmentScreen />);
    expect(screen.getByText(AND_ACKNOWLEDGE_OUR_RE)).toBeTruthy();
  });

  it("keeps Terms of Use, Community Code, and Privacy Statement as discrete named documents", () => {
    render(<EnrolmentScreen />);
    expect(screen.getByText("Terms of Use")).toBeTruthy();
    expect(screen.getByText("Community Code")).toBeTruthy();
    expect(screen.getByText("Privacy Statement")).toBeTruthy();
  });
});
