/**
 * The operations live in src/graphql/operations/account.graphql. Each one is imported on its own from the
 * generated file, so a page only downloads the queries it uses (run `npm run codegen` after editing them).
 */
export { AppShellDocument as AppShellQuery } from "../generated/docs/AppShellDocument";
export { AppConfigDocument as AppConfigQuery } from "../generated/docs/AppConfigDocument";
export { PendingGoogleSignupDocument as PendingGoogleSignupQuery } from "../generated/docs/PendingGoogleSignupDocument";
export { CompleteGoogleSignupDocument as CompleteGoogleSignupMutation } from "../generated/docs/CompleteGoogleSignupDocument";
export { RegisterDocument as RegisterMutation } from "../generated/docs/RegisterDocument";
export { LoginDocument as LoginMutation } from "../generated/docs/LoginDocument";
export { LogoutDocument as LogoutMutation } from "../generated/docs/LogoutDocument";
export { RequestPasswordResetDocument as RequestPasswordResetMutation } from "../generated/docs/RequestPasswordResetDocument";
export { ResetPasswordDocument as ResetPasswordMutation } from "../generated/docs/ResetPasswordDocument";
export { VerifyEmailDocument as VerifyEmailMutation } from "../generated/docs/VerifyEmailDocument";
export { RequestEmailVerificationDocument as RequestEmailVerificationMutation } from "../generated/docs/RequestEmailVerificationDocument";
export { RequestPhoneVerificationDocument as RequestPhoneVerificationMutation } from "../generated/docs/RequestPhoneVerificationDocument";
export { VerifyPhoneDocument as VerifyPhoneMutation } from "../generated/docs/VerifyPhoneDocument";
export { OnboardingDocument as OnboardingQuery } from "../generated/docs/OnboardingDocument";
export { CompleteOnboardingDocument as CompleteOnboardingMutation } from "../generated/docs/CompleteOnboardingDocument";
export { SwitchModeDocument as SwitchModeMutation } from "../generated/docs/SwitchModeDocument";
export { HomeDocument as HomeQuery } from "../generated/docs/HomeDocument";
export { NotificationsDocument as NotificationsQuery } from "../generated/docs/NotificationsDocument";
export { MarkNotificationReadDocument as MarkNotificationReadMutation } from "../generated/docs/MarkNotificationReadDocument";
export { NotificationReceivedDocument as NotificationReceivedSubscription } from "../generated/docs/NotificationReceivedDocument";
export { UnreadCountsDocument as UnreadCountsQuery } from "../generated/docs/UnreadCountsDocument";
export { LocationSharingDocument as LocationSharingQuery } from "../generated/docs/LocationSharingDocument";
export { SetMyLocationDocument as SetMyLocationMutation } from "../generated/docs/SetMyLocationDocument";
export { ClearMyLocationDocument as ClearMyLocationMutation } from "../generated/docs/ClearMyLocationDocument";
export { TwoFactorStatusDocument as TwoFactorStatusQuery } from "../generated/docs/TwoFactorStatusDocument";
export { StartTwoFactorSetupDocument as StartTwoFactorSetupMutation } from "../generated/docs/StartTwoFactorSetupDocument";
export { ConfirmTwoFactorSetupDocument as ConfirmTwoFactorSetupMutation } from "../generated/docs/ConfirmTwoFactorSetupDocument";
export { DisableTwoFactorDocument as DisableTwoFactorMutation } from "../generated/docs/DisableTwoFactorDocument";
export { RegenerateRecoveryCodesDocument as RegenerateRecoveryCodesMutation } from "../generated/docs/RegenerateRecoveryCodesDocument";
