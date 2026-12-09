import { privatePageMetadata } from "@/lib/seo/page-metadata";
import LoginForm from "./LoginForm";

type LoginPageProps = {
    searchParams: Promise<{
        passwordReset?: string;
        accountActivated?: string;
        registered?: string;
        activationRequired?: string;
        callbackUrl?: string;
        error?: string;
    }>;
};

function safeCallbackUrl(value?: string) {
    if (
        !value ||
        !value.startsWith("/") ||
        value.startsWith("//")
    ) {
        return "/post-login";
    }

    if (
        value === "/login" ||
        value.startsWith("/login?")
    ) {
        return "/post-login";
    }

    return value;
}


// Not for search engines.
export const metadata = privatePageMetadata("Log In");

export default async function LoginPage({
    searchParams,
}: LoginPageProps) {
    const params = await searchParams;

    return (
        <main className="bg-slate-50">
            <LoginForm
                passwordReset={
                    params.passwordReset === "true"
                }
                accountActivated={
                    params.accountActivated === "true"
                }
                registered={
                    params.registered === "true"
                }
                activationRequired={
                    params.activationRequired === "true"
                }
                linkError={
                    params.error === "activationExpired" ||
                    params.error === "invalidActivation"
                        ? "expired"
                        : params.error === "tooManyActivationAttempts"
                          ? "tooMany"
                          : undefined
                }
                callbackUrl={safeCallbackUrl(
                    params.callbackUrl,
                )}
            />
        </main>
    );
}