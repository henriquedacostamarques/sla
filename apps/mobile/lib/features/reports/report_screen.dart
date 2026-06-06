import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/providers.dart';

final selectedBiomarkerProvider = StateProvider<String>((ref) => 'vitamin_d');

final evolutionReportProvider = FutureProvider<Map<String, dynamic>>((ref) async {
  final client = ref.watch(apiClientProvider);
  final biomarker = ref.watch(selectedBiomarkerProvider);
  final session = ref.watch(sessionContextProvider);
  return client.fetchEvolutionReport(
    tenantId: session.tenantId,
    profileId: session.profileId,
    biomarker: biomarker,
  );
});

final shoppingListProvider = FutureProvider<Map<String, dynamic>>((ref) async {
  final client = ref.watch(apiClientProvider);
  final session = ref.watch(sessionContextProvider);
  return client.createShoppingList(
    tenantId: session.tenantId,
    profileId: session.profileId,
  );
});

class ReportScreen extends ConsumerWidget {
  const ReportScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final biomarker = ref.watch(selectedBiomarkerProvider);
    final report = ref.watch(evolutionReportProvider);
    final shoppingListFuture = ref.watch(shoppingListProvider);

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text('Relatórios', style: Theme.of(context).textTheme.headlineSmall),
        const SizedBox(height: 12),
        DropdownButtonFormField<String>(
          value: biomarker,
          items: const [
            DropdownMenuItem(value: 'vitamin_d', child: Text('Vitamina D')),
            DropdownMenuItem(value: 'vitamin_b12', child: Text('Vitamina B12')),
            DropdownMenuItem(value: 'homocysteine', child: Text('Homocisteína')),
          ],
          onChanged: (value) {
            if (value != null) {
              ref.read(selectedBiomarkerProvider.notifier).state = value;
            }
          },
          decoration: const InputDecoration(labelText: 'Biomarcador'),
        ),
        const SizedBox(height: 12),
        report.when(
          data: (data) {
            final series = (data['series'] as List<dynamic>).cast<Map<String, dynamic>>();
            return Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(data['motivational_feedback'] as String),
                    const SizedBox(height: 12),
                    for (final point in series)
                      Text('${point['captured_at']}: ${point['value']}'),
                  ],
                ),
              ),
            );
          },
          error: (error, _) => Text('Erro ao carregar relatório: $error'),
          loading: () => const Center(child: CircularProgressIndicator()),
        ),
        const SizedBox(height: 12),
        shoppingListFuture.when(
          data: (data) {
            final items = (data['items'] as List<dynamic>).cast<Map<String, dynamic>>();
            return Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Lista de compras', style: Theme.of(context).textTheme.titleMedium),
                    const SizedBox(height: 8),
                    for (final item in items.take(8))
                      Text('• ${item['label']} — ${item['reason']}'),
                  ],
                ),
              ),
            );
          },
          error: (error, _) => Text('Erro na lista de compras: $error'),
          loading: () => const SizedBox.shrink(),
        ),
      ],
    );
  }
}
