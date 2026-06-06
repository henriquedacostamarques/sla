import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/providers.dart';

class ProtocolUploadScreen extends ConsumerStatefulWidget {
  const ProtocolUploadScreen({super.key});

  @override
  ConsumerState<ProtocolUploadScreen> createState() => _ProtocolUploadScreenState();
}

class _ProtocolUploadScreenState extends ConsumerState<ProtocolUploadScreen> {
  final fileNameController = TextEditingController(text: 'meu-protocolo.txt');
  final rawTextController = TextEditingController(
    text:
        'Protocolo de dieta detox com vegetais crucíferos, controle glicêmico, alecrim, açafrão e suporte com ginkgo.',
  );
  String selectedLayer = 'detox_layer';
  String responseText = '';
  String? selectedCoreRulesetId;
  String? selectedDetoxRulesetId;
  String? selectedBiohackRulesetId;

  @override
  void dispose() {
    fileNameController.dispose();
    rawTextController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final client = ref.watch(apiClientProvider);
    final session = ref.watch(sessionContextProvider);

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text('Uploads seguros', style: Theme.of(context).textTheme.headlineSmall),
        const SizedBox(height: 12),
        DropdownButtonFormField<String>(
          value: selectedLayer,
          items: const [
            DropdownMenuItem(value: 'core_method', child: Text('Core Method')),
            DropdownMenuItem(value: 'detox_layer', child: Text('Detox Layer')),
            DropdownMenuItem(value: 'biohack_layer', child: Text('Biohack Layer')),
          ],
          onChanged: (value) => setState(() => selectedLayer = value ?? selectedLayer),
          decoration: const InputDecoration(labelText: 'Camada alvo'),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: fileNameController,
          decoration: const InputDecoration(labelText: 'Nome do arquivo'),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: rawTextController,
          decoration: const InputDecoration(labelText: 'Conteúdo do protocolo'),
          maxLines: 8,
        ),
        const SizedBox(height: 12),
        FilledButton(
          onPressed: () async {
            final response = await client.submitProtocolText(
              tenantId: session.tenantId,
              profileId: session.profileId,
              layer: selectedLayer,
              fileName: fileNameController.text,
              rawText: rawTextController.text,
            );
            setState(() => responseText = response.toString());
          },
          child: const Text('Validar e estruturar'),
        ),
        const SizedBox(height: 16),
        if (responseText.isNotEmpty)
          SelectableText(
            responseText,
            style: Theme.of(context).textTheme.bodySmall,
          ),
        const SizedBox(height: 16),
        FutureBuilder<List<dynamic>>(
          future: client.listProtocolRulesets(
            tenantId: session.tenantId,
            profileId: session.profileId,
          ),
          builder: (context, snapshot) {
            if (!snapshot.hasData) {
              return const SizedBox.shrink();
            }

            final rulesets = snapshot.data!.cast<Map<String, dynamic>>();

            return Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Camadas ativas', style: Theme.of(context).textTheme.titleMedium),
                    const SizedBox(height: 8),
                    for (final ruleset in rulesets.take(5))
                      Text('• ${ruleset['layer']}: ${ruleset['name']}'),
                    const SizedBox(height: 12),
                    FutureBuilder<List<dynamic>>(
                      future: client.fetchProtocolSelections(
                        tenantId: session.tenantId,
                        profileId: session.profileId,
                      ),
                      builder: (context, selectionSnapshot) {
                        if (!selectionSnapshot.hasData) {
                          return const SizedBox.shrink();
                        }

                        final selections =
                            selectionSnapshot.data!.cast<Map<String, dynamic>>();
                        final layerMap = {
                          for (final selection in selections)
                            selection['layer'] as String: selection,
                        };
                        selectedCoreRulesetId ??=
                            layerMap['core_method']?['ruleset_id'] as String?;
                        selectedDetoxRulesetId ??=
                            layerMap['detox_layer']?['ruleset_id'] as String?;
                        selectedBiohackRulesetId ??=
                            layerMap['biohack_layer']?['ruleset_id'] as String?;

                        Widget buildSelector(
                          String layer,
                          String label,
                          String? currentValue,
                          ValueChanged<String?> onChanged,
                        ) {
                          final filtered = rulesets.where((item) => item['layer'] == layer).toList();
                          return DropdownButtonFormField<String>(
                            value: currentValue,
                            items: filtered
                                .map(
                                  (item) => DropdownMenuItem<String>(
                                    value: item['id'] as String?,
                                    child: Text(item['name'] as String),
                                  ),
                                )
                                .toList(),
                            onChanged: onChanged,
                            decoration: InputDecoration(labelText: label),
                          );
                        }

                        return Column(
                          children: [
                            buildSelector(
                              'core_method',
                              'Core ativo',
                              selectedCoreRulesetId,
                              (value) => setState(() => selectedCoreRulesetId = value),
                            ),
                            buildSelector(
                              'detox_layer',
                              'Detox ativo',
                              selectedDetoxRulesetId,
                              (value) => setState(() => selectedDetoxRulesetId = value),
                            ),
                            buildSelector(
                              'biohack_layer',
                              'Biohack ativo',
                              selectedBiohackRulesetId,
                              (value) => setState(() => selectedBiohackRulesetId = value),
                            ),
                            const SizedBox(height: 12),
                            FilledButton(
                              onPressed: () async {
                                await client.updateProtocolSelection(
                                  tenantId: session.tenantId,
                                  profileId: session.profileId,
                                  layer: 'core_method',
                                  rulesetId: selectedCoreRulesetId,
                                  enabled: selectedCoreRulesetId != null,
                                );
                                await client.updateProtocolSelection(
                                  tenantId: session.tenantId,
                                  profileId: session.profileId,
                                  layer: 'detox_layer',
                                  rulesetId: selectedDetoxRulesetId,
                                  enabled: selectedDetoxRulesetId != null,
                                );
                                await client.updateProtocolSelection(
                                  tenantId: session.tenantId,
                                  profileId: session.profileId,
                                  layer: 'biohack_layer',
                                  rulesetId: selectedBiohackRulesetId,
                                  enabled: selectedBiohackRulesetId != null,
                                );
                                setState(() => responseText = 'Seleção de protocolos atualizada.');
                              },
                              child: const Text('Salvar protocolos ativos'),
                            ),
                          ],
                        );
                      },
                    ),
                  ],
                ),
              ),
            );
          },
        ),
      ],
    );
  }
}
