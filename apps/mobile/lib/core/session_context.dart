class SessionContext {
  const SessionContext({
    required this.tenantId,
    required this.profileId,
  });

  final String tenantId;
  final String profileId;

  SessionContext copyWith({
    String? tenantId,
    String? profileId,
  }) {
    return SessionContext(
      tenantId: tenantId ?? this.tenantId,
      profileId: profileId ?? this.profileId,
    );
  }
}

const demoTenantId = '11111111-1111-4111-8111-111111111111';
const demoProfileId = '22222222-2222-4222-8222-222222222222';

