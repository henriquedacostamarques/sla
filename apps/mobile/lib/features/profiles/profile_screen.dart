import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/providers.dart';
import '../dashboard/dashboard_screen.dart';

final tenantOverviewProvider = FutureProvider<Map<String, dynamic>>((ref) async {
  final session = ref.watch(sessionContextProvider);
  return ref.watch(apiClientProvider).fetchTenantOverview(tenantId: session.tenantId);
});

final tenantProfilesProvider = FutureProvider<List<dynamic>>((ref) async {
  final session = ref.watch(sessionContextProvider);
  return ref.watch(apiClientProvider).listProfiles(tenantId: session.tenantId);
});

final selectedProfileSnapshotProvider = FutureProvider<Map<String, dynamic>>((ref) async {
  final session = ref.watch(sessionContextProvider);
  return ref.watch(apiClientProvider).fetchSnapshot(
        tenantId: session.tenantId,
        profileId: session.profileId,
      );
});

final selectedProfilePreferencesProvider = FutureProvider<Map<String, dynamic>>((ref) async {
  final session = ref.watch(sessionContextProvider);
  return ref.watch(apiClientProvider).fetchProfilePreferences(
        tenantId: session.tenantId,
        profileId: session.profileId,
      );
});

final selectedTrainingScheduleProvider = FutureProvider<Map<String, dynamic>>((ref) async {
  final session = ref.watch(sessionContextProvider);
  return ref.watch(apiClientProvider).fetchTrainingSchedule(
        tenantId: session.tenantId,
        profileId: session.profileId,
      );
});

const _days = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];

const _dayLabels = {
  'monday': 'Segunda',
  'tuesday': 'Terça',
  'wednesday': 'Quarta',
  'thursday': 'Quinta',
  'friday': 'Sexta',
  'saturday': 'Sábado',
  'sunday': 'Domingo',
};

const _trainingOptions = {
  'strength': 'Força',
  'hiit': 'HIIT',
  'zone2': 'Zona 2',
  'active_recovery': 'Recuperação',
  'off': 'OFF',
};

class ProfileScreen extends ConsumerStatefulWidget {
  const ProfileScreen({super.key});

  @override
  ConsumerState<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends ConsumerState<ProfileScreen> {
  final nameController = TextEditingController(text: 'Novo Familiar');
  final ageController = TextEditingController(text: '38');
  final medicationController = TextEditingController(text: 'Magnesium 400mg');
  final hydrationController = TextEditingController(text: '40');
  final hydrationFocusController = TextEditingController(text: '16');
  final fastingStartController = TextEditingController(text: '20');
  final fastingEndController = TextEditingController(text: '10');

  String selectedRelationship = 'other';
  bool fastingEnabled = false;
  String feedback = '';
  String? initializedProfileId;
  final Map<String, String> scheduleSelections = {
    for (final day in _days) day: 'off',
  };

  @override
  void dispose() {
    nameController.dispose();
    ageController.dispose();
    medicationController.dispose();
    hydrationController.dispose();
    hydrationFocusController.dispose();
    fastingStartController.dispose();
    fastingEndController.dispose();
    super.dispose();
  }

  void _hydratePreferenceState(Map<String, dynamic> preferences, String profileId) {
    if (initializedProfileId == profileId) {
      return;
    }

    initializedProfileId = profileId;
    hydrationController.text = '${preferences['hydration_ml_per_kg']}';
    hydrationFocusController.text = '${preferences['hydration_focus_until_hour']}';
    fastingEnabled = preferences['fasting_enabled'] as bool? ?? false;
    fastingStartController.text = '${preferences['fasting_start_hour'] ?? 20}';
    fastingEndController.text = '${preferences['fasting_end_hour'] ?? 10}';
  }

  void _hydrateScheduleState(Map<String, dynamic> schedule) {
    final entries = (schedule['entries'] as List<dynamic>).cast<Map<String, dynamic>>();
    for (final day in _days) {
      final match = entries.where((entry) => entry['day_of_week'] == day);
      scheduleSelections[day] =
          match.isNotEmpty ? (match.first['training_type'] as String? ?? 'off') : 'off';
    }
  }

  @override
  Widget build(BuildContext context) {
    final session = ref.watch(sessionContextProvider);
    final apiClient = ref.watch(apiClientProvider);
    final overviewAsync = ref.watch(tenantOverviewProvider);
    final profilesAsync = ref.watch(tenantProfilesProvider);
    final snapshotAsync = ref.watch(selectedProfileSnapshotProvider);
    final preferencesAsync = ref.watch(selectedProfilePreferencesProvider);
    final scheduleAsync = ref.watch(selectedTrainingScheduleProvider);

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text('Perfis da família', style: Theme.of(context).textTheme.headlineSmall),
        const SizedBox(height: 12),
        overviewAsync.when(
          data: (overview) => Card(
            child: ListTile(
              title: Text(overview['tenant']['name'] as String),
              subtitle: Text(
                'Perfis: ${(overview['profiles'] as List<dynamic>).length} • '
                'Protocolos ativos: ${overview['active_protocol_count']} • '
                'Alertas: ${overview['active_alert_count']}',
              ),
            ),
          ),
          error: (error, _) => Text('Erro no overview: $error'),
          loading: () => const LinearProgressIndicator(),
        ),
        const SizedBox(height: 12),
        profilesAsync.when(
          data: (profiles) => Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Selecionar perfil', style: Theme.of(context).textTheme.titleMedium),
                  const SizedBox(height: 8),
                  for (final profile in profiles.cast<Map<String, dynamic>>())
                    RadioListTile<String>(
                      dense: true,
                      contentPadding: EdgeInsets.zero,
                      title: Text(profile['name'] as String),
                      subtitle: Text(
                        '${profile['relationship']} • ${profile['age_years']} anos',
                      ),
                      value: profile['id'] as String,
                      groupValue: session.profileId,
                      onChanged: (value) {
                        if (value != null) {
                          initializedProfileId = null;
                          ref.read(sessionContextProvider.notifier).state =
                              session.copyWith(profileId: value);
                        }
                      },
                    ),
                ],
              ),
            ),
          ),
          error: (error, _) => Text('Erro ao listar perfis: $error'),
          loading: () => const LinearProgressIndicator(),
        ),
        const SizedBox(height: 12),
        snapshotAsync.when(
          data: (snapshot) => Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Perfil ativo', style: Theme.of(context).textTheme.titleMedium),
                  const SizedBox(height: 8),
                  Text('${snapshot['profile_name']} • ${snapshot['age_years']} anos'),
                  const SizedBox(height: 8),
                  Text('Medicações', style: Theme.of(context).textTheme.labelLarge),
                  const SizedBox(height: 4),
                  for (final medication in (snapshot['medications'] as List<dynamic>))
                    Text('• ${medication['name']} ${medication['dosage'] ?? ''}'),
                ],
              ),
            ),
          ),
          error: (error, _) => Text('Erro ao carregar perfil ativo: $error'),
          loading: () => const LinearProgressIndicator(),
        ),
        const SizedBox(height: 12),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Adicionar familiar', style: Theme.of(context).textTheme.titleMedium),
                const SizedBox(height: 8),
                TextField(
                  controller: nameController,
                  decoration: const InputDecoration(labelText: 'Nome'),
                ),
                TextField(
                  controller: ageController,
                  decoration: const InputDecoration(labelText: 'Idade'),
                  keyboardType: TextInputType.number,
                ),
                DropdownButtonFormField<String>(
                  value: selectedRelationship,
                  items: const [
                    DropdownMenuItem(value: 'spouse', child: Text('Cônjuge')),
                    DropdownMenuItem(value: 'child', child: Text('Filho(a)')),
                    DropdownMenuItem(value: 'parent', child: Text('Pai/Mãe')),
                    DropdownMenuItem(value: 'other', child: Text('Outro')),
                  ],
                  onChanged: (value) {
                    setState(() => selectedRelationship = value ?? selectedRelationship);
                  },
                  decoration: const InputDecoration(labelText: 'Relação'),
                ),
                const SizedBox(height: 12),
                FilledButton(
                  onPressed: () async {
                    final created = await apiClient.createProfile(
                      tenantId: session.tenantId,
                      name: nameController.text,
                      relationship: selectedRelationship,
                      ageYears: int.parse(ageController.text),
                    );
                    ref.invalidate(tenantOverviewProvider);
                    ref.invalidate(tenantProfilesProvider);
                    setState(() => feedback = 'Perfil criado: ${created['name']}');
                  },
                  child: const Text('Criar perfil'),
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
                Text('Atualizar medicação do perfil ativo',
                    style: Theme.of(context).textTheme.titleMedium),
                const SizedBox(height: 8),
                TextField(
                  controller: medicationController,
                  decoration: const InputDecoration(
                    labelText: 'Medicamento (ex.: Ginkgo 120mg)',
                  ),
                ),
                const SizedBox(height: 12),
                FilledButton(
                  onPressed: () async {
                    final parts = medicationController.text.split(' ');
                    final medicationName = parts.first;
                    final dosage = parts.length > 1 ? parts.sublist(1).join(' ') : null;

                    await apiClient.updateProfileMedications(
                      tenantId: session.tenantId,
                      profileId: session.profileId,
                      medications: [
                        {
                          'name': medicationName,
                          if (dosage != null) 'dosage': dosage,
                          'schedule': 'manual',
                        },
                      ],
                    );

                    ref.invalidate(selectedProfileSnapshotProvider);
                    setState(() => feedback = 'Medicação do perfil ativo atualizada.');
                  },
                  child: const Text('Salvar medicação'),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        preferencesAsync.when(
          data: (preferences) {
            _hydratePreferenceState(preferences, session.profileId);

            return Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Hidratação e jejum', style: Theme.of(context).textTheme.titleMedium),
                    const SizedBox(height: 8),
                    TextField(
                      controller: hydrationController,
                      decoration: const InputDecoration(labelText: 'ml por kg'),
                      keyboardType: TextInputType.number,
                    ),
                    TextField(
                      controller: hydrationFocusController,
                      decoration: const InputDecoration(labelText: 'Concentrar até hora'),
                      keyboardType: TextInputType.number,
                    ),
                    SwitchListTile(
                      contentPadding: EdgeInsets.zero,
                      title: const Text('Jejum ativo'),
                      value: fastingEnabled,
                      onChanged: (value) => setState(() => fastingEnabled = value),
                    ),
                    if (fastingEnabled) ...[
                      TextField(
                        controller: fastingStartController,
                        decoration: const InputDecoration(labelText: 'Início do jejum'),
                        keyboardType: TextInputType.number,
                      ),
                      TextField(
                        controller: fastingEndController,
                        decoration: const InputDecoration(labelText: 'Fim do jejum'),
                        keyboardType: TextInputType.number,
                      ),
                    ],
                    const SizedBox(height: 12),
                    FilledButton(
                      onPressed: () async {
                        await apiClient.updateProfilePreferences(
                          tenantId: session.tenantId,
                          profileId: session.profileId,
                          preferences: {
                            'hydration_ml_per_kg': double.parse(hydrationController.text),
                            'hydration_focus_until_hour':
                                int.parse(hydrationFocusController.text),
                            'fasting_enabled': fastingEnabled,
                            'fasting_start_hour':
                                fastingEnabled ? int.parse(fastingStartController.text) : null,
                            'fasting_end_hour':
                                fastingEnabled ? int.parse(fastingEndController.text) : null,
                          },
                        );
                        ref.invalidate(selectedProfilePreferencesProvider);
                        ref.invalidate(selectedProfileSnapshotProvider);
                        setState(() => feedback = 'Preferências do perfil salvas.');
                      },
                      child: const Text('Salvar preferências'),
                    ),
                  ],
                ),
              ),
            );
          },
          error: (error, _) => Text('Erro ao carregar preferências: $error'),
          loading: () => const LinearProgressIndicator(),
        ),
        const SizedBox(height: 12),
        scheduleAsync.when(
          data: (schedule) {
            _hydrateScheduleState(schedule);

            return Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Agenda semanal de treinos',
                        style: Theme.of(context).textTheme.titleMedium),
                    const SizedBox(height: 8),
                    for (final day in _days)
                      DropdownButtonFormField<String>(
                        value: scheduleSelections[day],
                        items: _trainingOptions.entries
                            .map(
                              (entry) => DropdownMenuItem<String>(
                                value: entry.key,
                                child: Text('${_dayLabels[day]} • ${entry.value}'),
                              ),
                            )
                            .toList(),
                        onChanged: (value) {
                          setState(() => scheduleSelections[day] = value ?? 'off');
                        },
                        decoration: InputDecoration(labelText: _dayLabels[day]),
                      ),
                    const SizedBox(height: 12),
                    FilledButton(
                      onPressed: () async {
                        await apiClient.updateTrainingSchedule(
                          tenantId: session.tenantId,
                          profileId: session.profileId,
                          entries: _days
                              .map(
                                (day) => {
                                  'day_of_week': day,
                                  'training_type': scheduleSelections[day],
                                  'label': _trainingOptions[scheduleSelections[day]] ?? 'OFF',
                                  if (scheduleSelections[day] == 'zone2')
                                    'target_heart_rate_min': 90,
                                  if (scheduleSelections[day] == 'zone2')
                                    'target_heart_rate_max': 110,
                                  if (scheduleSelections[day] == 'hiit') 'interval_work_seconds': 30,
                                  if (scheduleSelections[day] == 'hiit') 'interval_rest_seconds': 90,
                                },
                              )
                              .toList(),
                        );
                        ref.invalidate(selectedTrainingScheduleProvider);
                        ref.invalidate(selectedProfileSnapshotProvider);
                        ref.invalidate(dashboardBundleProvider);
                        setState(() => feedback = 'Agenda semanal atualizada.');
                      },
                      child: const Text('Salvar agenda'),
                    ),
                  ],
                ),
              ),
            );
          },
          error: (error, _) => Text('Erro ao carregar agenda: $error'),
          loading: () => const LinearProgressIndicator(),
        ),
        const SizedBox(height: 12),
        if (feedback.isNotEmpty) Text(feedback),
      ],
    );
  }
}
