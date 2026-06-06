import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'network/api_client.dart';
import 'session_context.dart';

final apiClientProvider = Provider<HealthApiClient>((ref) {
  return HealthApiClient();
});

final sessionContextProvider = StateProvider<SessionContext>((ref) {
  return const SessionContext(
    tenantId: demoTenantId,
    profileId: demoProfileId,
  );
});
