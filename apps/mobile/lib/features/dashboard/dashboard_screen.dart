import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/providers.dart';

final dashboardBundleProvider = FutureProvider<Map<String, dynamic>>((ref) async {
  final client = ref.watch(apiClientProvider);
  final session = ref.watch(sessionContextProvider);
  final snapshot = await client.fetchSnapshot(
    tenantId: session.tenantId,
    profileId: session.profileId,
  );
  final dailyScript = await client.createDailyScript(
    tenantId: session.tenantId,
    profileId: session.profileId,
  );
  final recentAlerts = await client.listAlerts(
    tenantId: session.tenantId,
    profileId: session.profileId,
  );
  final recentScripts = await client.listDailyScripts(
    tenantId: session.tenantId,
    profileId: session.profileId,
  );
  final recommendationRuns = await client.listRecommendationRuns(
    tenantId: session.tenantId,
    profileId: session.profileId,
  );
  final auditEvents = await client.listAuditEvents(
    tenantId: session.tenantId,
    profileId: session.profileId,
  );

  return {
    'snapshot': snapshot,
    'dailyScript': dailyScript,
    'recentAlerts': recentAlerts,
    'recentScripts': recentScripts,
    'recommendationRuns': recommendationRuns,
    'auditEvents': auditEvents,
  };
});

class DashboardScreen extends ConsumerWidget {
  const DashboardScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final bundle = ref.watch(dashboardBundleProvider);

    return bundle.when(
      data: (data) {
        final snapshot = data['snapshot'] as Map<String, dynamic>;
        final dailyScript = data['dailyScript'] as Map<String, dynamic>;
        final hydration = dailyScript['hydration_target'] as Map<String, dynamic>;
        final fasting = dailyScript['fasting_guidance'] as Map<String, dynamic>;
        final alerts = (dailyScript['interaction_alerts'] as List<dynamic>? ?? [])
            .cast<Map<String, dynamic>>();
        final recentAlerts = (data['recentAlerts'] as List<dynamic>).cast<Map<String, dynamic>>();
        final recentScripts = (data['recentScripts'] as List<dynamic>).cast<Map<String, dynamic>>();
        final recommendationRuns =
            (data['recommendationRuns'] as List<dynamic>).cast<Map<String, dynamic>>();
        final auditEvents = (data['auditEvents'] as List<dynamic>).cast<Map<String, dynamic>>();

        return ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Text(
              'Hoje • ${snapshot['profile_name']}',
              style: Theme.of(context).textTheme.headlineSmall,
            ),
            const SizedBox(height: 12),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Text(dailyScript['summary'] as String),
              ),
            ),
            const SizedBox(height: 12),
            _MetricCard(
              title: 'Hidratação',
              value: '${hydration['target_ml']} ml',
              subtitle: '70% até ${hydration['focus_until_hour']}h',
            ),
            const SizedBox(height: 12),
            _MetricCard(
              title: 'Jejum',
              value: fasting['enabled'] == true ? 'Ativo' : 'Desligado',
              subtitle: fasting['rationale'] as String,
            ),
            const SizedBox(height: 12),
            _MetricCard(
              title: 'Treino',
              value: '${dailyScript['training_adjustment']['adjusted']}',
              subtitle: dailyScript['training_adjustment']['rationale'] as String,
            ),
            const SizedBox(height: 12),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Sequência alimentar', style: Theme.of(context).textTheme.titleMedium),
                    const SizedBox(height: 8),
                    for (final item in (dailyScript['meal_ordering_guidance'] as List<dynamic>))
                      Text('• $item'),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 12),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Alertas', style: Theme.of(context).textTheme.titleMedium),
                    const SizedBox(height: 8),
                    if (alerts.isEmpty) const Text('Nenhum alerta crítico no momento.'),
                    for (final alert in alerts)
                      ListTile(
                        dense: true,
                        contentPadding: EdgeInsets.zero,
                        title: Text(alert['title'] as String),
                        subtitle: Text(alert['message'] as String),
                        leading: const Icon(Icons.warning_amber_rounded),
                      ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 12),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Histórico recente', style: Theme.of(context).textTheme.titleMedium),
                    const SizedBox(height: 8),
                    if (recentScripts.isEmpty) const Text('Nenhum script histórico ainda.'),
                    for (final script in recentScripts.take(3))
                      Text('• ${script['generated_at']}'),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 12),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Alertas persistidos', style: Theme.of(context).textTheme.titleMedium),
                    const SizedBox(height: 8),
                    if (recentAlerts.isEmpty) const Text('Sem alertas persistidos.'),
                    for (final alert in recentAlerts.take(3))
                      Text('• ${alert['severity']}: ${alert['title']}'),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 12),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Runs consultivos', style: Theme.of(context).textTheme.titleMedium),
                    const SizedBox(height: 8),
                    if (recommendationRuns.isEmpty) const Text('Nenhum run salvo ainda.'),
                    for (final run in recommendationRuns.take(3))
                      Text('• ${run['created_at']}'),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 12),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Auditoria recente', style: Theme.of(context).textTheme.titleMedium),
                    const SizedBox(height: 8),
                    if (auditEvents.isEmpty) const Text('Nenhum evento auditado ainda.'),
                    for (final event in auditEvents.take(4))
                      Text('• ${event['entity_type']}: ${event['action']}'),
                  ],
                ),
              ),
            ),
          ],
        );
      },
      error: (error, _) => Center(child: Text('Erro ao carregar dashboard: $error')),
      loading: () => const Center(child: CircularProgressIndicator()),
    );
  }
}

class _MetricCard extends StatelessWidget {
  const _MetricCard({
    required this.title,
    required this.value,
    required this.subtitle,
  });

  final String title;
  final String value;
  final String subtitle;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: ListTile(
        title: Text(title),
        subtitle: Text(subtitle),
        trailing: Text(
          value,
          style: Theme.of(context).textTheme.titleMedium,
        ),
      ),
    );
  }
}
