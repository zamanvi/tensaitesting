<?php

use App\Models\FormTemplate;
use App\Models\FormTemplateField;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // Countries a candidate can choose for their CV. Each one carries its own paper
        // size and a list of items that are NOT shown in that country's format. Admin
        // edits this list; adding a country needs no code change.
        Schema::create('cv_destinations', function (Blueprint $table) {
            $table->id();
            $table->string('code', 40)->unique();
            $table->string('name_en', 80);
            $table->string('name_bn', 80)->nullable();
            $table->string('name_ja', 80)->nullable();
            $table->string('paper', 20)->default('a4');
            $table->json('hidden_items')->nullable();
            $table->boolean('is_active')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->string('note', 255)->nullable();
            $table->timestamps();
        });

        $now  = now();
        $rows = [
            ['japan',  'Japan',         'জাপান',         '日本',         'b5',     [],                 1],
            ['usa',    'USA',           'যুক্তরাষ্ট্র',   'アメリカ',      'letter', ['photo', 'age'],   2],
            ['canada', 'Canada',        'কানাডা',        'カナダ',        'letter', ['photo', 'age'],   3],
            ['europe', 'Europe',        'ইউরোপ',        'ヨーロッパ',    'a4',     [],                 4],
            ['other',  'Other country', 'অন্য দেশ',      'その他の国',    'a4',     [],                 5],
        ];
        foreach ($rows as [$code, $en, $bn, $ja, $paper, $hidden, $order]) {
            DB::table('cv_destinations')->insert([
                'code' => $code, 'name_en' => $en, 'name_bn' => $bn, 'name_ja' => $ja,
                'paper' => $paper, 'hidden_items' => json_encode($hidden),
                'is_active' => true, 'sort_order' => $order,
                'created_at' => $now, 'updated_at' => $now,
            ]);
        }

        // The Job CV form: the free-text "country" question is replaced by the country choice.
        // The old question stays in the data (inactive) so nothing is lost.
        $template = FormTemplate::where(['country' => 'Job CV', 'visa_type' => 'Job CV', 'name' => 'Job CV'])->first();
        if ($template && ! FormTemplateField::where('form_template_id', $template->id)->where('field_key', 'cv_destinations')->exists()) {
            $old = FormTemplateField::where('form_template_id', $template->id)->where('field_key', 'target_country')->first();
            if ($old) {
                FormTemplateField::create([
                    'form_template_id'    => $template->id,
                    'form_field_group_id' => $old->form_field_group_id,
                    'form_field_box_id'   => $old->form_field_box_id,
                    'field_key'           => 'cv_destinations',
                    'label'               => 'Countries you want your CV for / যে দেশগুলোর জন্য CV চান',
                    'field_type'          => 'text',
                    'is_required'         => true,
                    'box_size'            => 'full',
                    'sort_order'          => $old->sort_order,
                    'is_active'           => true,
                ]);
                $old->update(['is_active' => false]);
            }
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('cv_destinations');
    }
};
