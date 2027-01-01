from rest_framework import serializers
from .models import Category, Product, Customer, Supplier, Expense, ProductionCost, Sale, SaleItem, StockMovement, Company


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ['id', 'name', 'description', 'created_at']
        read_only_fields = ['id', 'created_at']


class ProductSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name', read_only=True)

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data['purchase_price'] = self.context.get('auto_purchase_price', 0.0)
        return data

    class Meta:
        model = Product
        fields = [
            'id', 'code', 'name', 'composition', 'size', 'category', 'category_name',
            'unit', 'selling_price', 'purchase_price', 'current_stock',
            'min_stock', 'max_stock', 'location', 'active',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at', 'purchase_price']


class CustomerSerializer(serializers.ModelSerializer):
    layout_url = serializers.SerializerMethodField()
    layout_name = serializers.SerializerMethodField()

    class Meta:
        model = Customer
        fields = [
            'id', 'code', 'name', 'document', 'email', 'phone',
            'zipcode', 'address', 'neighborhood', 'city', 'state', 'notes',
            'layout', 'layout_url', 'layout_name', 'active', 'created_at'
        ]
        read_only_fields = ['id', 'layout_url', 'layout_name', 'created_at']

    def get_layout_url(self, obj):
        if obj.layout:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.layout.url)
            return obj.layout.url
        return None

    def get_layout_name(self, obj):
        if obj.layout:
            import os
            return os.path.basename(obj.layout.name)
        return None

    def validate_document(self, value):
        if not value:
            return value
        normalized = value.replace('.', '').replace('/', '').replace('-', '').strip()
        existing = Customer.objects.exclude(pk=self.instance.pk if self.instance else None)
        for obj in existing.filter(document__isnull=False).exclude(document=''):
            if obj.document.replace('.', '').replace('/', '').replace('-', '').strip() == normalized:
                raise serializers.ValidationError(
                    f'Já existe um cliente cadastrado com este CNPJ/CPF ({value}). '
                    f'Cadastro: {obj.code} - {obj.name}'
                )
        return value


class SupplierSerializer(serializers.ModelSerializer):
    class Meta:
        model = Supplier
        fields = [
            'id', 'code', 'name', 'document', 'contact_name', 'email',
            'phone', 'zipcode', 'address', 'neighborhood', 'city', 'state', 'notes', 'active', 'created_at'
        ]
        read_only_fields = ['id', 'created_at']

    def validate_document(self, value):
        if not value:
            return value
        normalized = value.replace('.', '').replace('/', '').replace('-', '').strip()
        existing = Supplier.objects.exclude(pk=self.instance.pk if self.instance else None)
        for obj in existing.filter(document__isnull=False).exclude(document=''):
            if obj.document.replace('.', '').replace('/', '').replace('-', '').strip() == normalized:
                raise serializers.ValidationError(
                    f'Já existe um fornecedor cadastrado com este CNPJ ({value}). '
                    f'Cadastro: {obj.code} - {obj.name}'
                )
        return value


class ExpenseSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name', read_only=True, allow_null=True)

    class Meta:
        model = Expense
        fields = [
            'id', 'name', 'amount', 'expense_type', 'category', 'category_name',
            'date', 'notes', 'installment_group', 'installment_number', 'total_installments',
            'active', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'installment_group', 'installment_number', 'total_installments', 'created_at', 'updated_at']


class ProductionCostSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source='product.name', read_only=True)
    product_code = serializers.CharField(source='product.code', read_only=True)
    customer_name = serializers.CharField(source='customer.name', read_only=True, allow_null=True)
    locked_by_sale_number = serializers.CharField(source='locked_by_sale.sale_number', read_only=True, allow_null=True)
    locked_by_sale_customer = serializers.CharField(source='locked_by_sale.customer.name', read_only=True, allow_null=True)
    
    class Meta:
        model = ProductionCost
        fields = [
            'id', 'product', 'product_name', 'product_code', 'customer', 'customer_name', 'description', 
            'cost_type', 'value', 'date', 'notes', 'quantity', 'cost_category',
            'refinement_code', 'refinement_name', 'is_locked', 
            'locked_by_sale', 'locked_by_sale_number', 'locked_by_sale_customer', 'locked_at', 'created_at'
        ]
        read_only_fields = ['id', 'created_at', 'is_locked', 'locked_by_sale', 'locked_at']


class SaleItemSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source='product.name', read_only=True)
    product_code = serializers.CharField(source='product.code', read_only=True)
    
    class Meta:
        model = SaleItem
        fields = [
            'id', 'product', 'product_name', 'product_code',
            'quantity', 'unit_price', 'unit_cost', 'cost_refinement_code',
            'cost_snapshot', 'cost_calculated_at', 'discount', 
            'tax', 'freight', 'total_price', 'total_cost', 'profit', 'item_status'
        ]
        read_only_fields = ['id', 'total_price', 'total_cost', 'profit', 'cost_calculated_at']


class SaleSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source='customer.name', read_only=True, allow_null=True)
    customer_code = serializers.CharField(source='customer.code', read_only=True, allow_null=True)
    customer_state = serializers.CharField(source='customer.state', read_only=True, allow_null=True)
    items = SaleItemSerializer(many=True, read_only=True)
    
    class Meta:
        model = Sale
        fields = [
            'id', 'sale_number', 'sale_type', 'customer', 'customer_code', 'customer_name', 'customer_state', 'sale_date',
            'total_amount', 'discount', 'final_amount', 'payment_method', 'nf', 'tax_percentage',
            'status', 'notes', 'created_at', 'items'
        ]
        read_only_fields = ['id', 'final_amount', 'created_at']


class SaleCreateSerializer(serializers.ModelSerializer):
    items = SaleItemSerializer(many=True)
    sale_date = serializers.DateField(input_formats=['%Y-%m-%d', 'iso-8601'])
    
    class Meta:
        model = Sale
        fields = [
            'id', 'sale_number', 'sale_type', 'customer', 'sale_date', 'total_amount',
            'discount', 'payment_method', 'nf', 'tax_percentage', 'status', 'notes', 'items'
        ]
        read_only_fields = ['id']
    
    def validate(self, attrs):
        items_data = attrs.get('items', [])
        errors = []
        for item_data in items_data:
            product = item_data.get('product')
            quantity = item_data.get('quantity', 0)
            if product and float(product.current_stock) < float(quantity):
                errors.append(
                    f"Produto com estoque indisponível: '{product.name}' "
                    f"(estoque: {product.current_stock}, solicitado: {quantity})"
                )
        if errors:
            raise serializers.ValidationError({'stock': errors})
        return attrs

    def validate_sale_date(self, value):
        """Garante que a data seja interpretada corretamente sem conversão de timezone"""
        from datetime import datetime, date
        
        # Se for string, converte para date
        if isinstance(value, str):
            try:
                value = datetime.strptime(value, '%Y-%m-%d').date()
            except ValueError:
                pass
        
        # Se for datetime, pega apenas a data
        if isinstance(value, datetime):
            value = value.date()
        
        print(f"Data validada: {value} (tipo: {type(value)})")
        return value
    
    def create(self, validated_data):
        items_data = validated_data.pop('items')
        sale = Sale.objects.create(**validated_data)
        
        for item_data in items_data:
            sale_item = SaleItem.objects.create(sale=sale, **item_data)
            product = sale_item.product
            product.current_stock = float(product.current_stock) - float(sale_item.quantity)
            product.save()
        
        if sale.sale_type == 'uniforme':
            all_delivered = sale.items.count() > 0 and all(
                i.item_status == 'entregue' for i in sale.items.all()
            )
            sale.status = 'liquidado' if all_delivered else 'em_producao'
            sale.save()
        
        return sale
    
    def update(self, instance, validated_data):
        items_data = validated_data.pop('items', None)
        
        for old_item in instance.items.all():
            product = old_item.product
            product.current_stock = float(product.current_stock) + float(old_item.quantity)
            product.save()
        
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        
        if items_data is not None:
            instance.items.all().delete()
            for item_data in items_data:
                sale_item = SaleItem.objects.create(sale=instance, **item_data)
                product = sale_item.product
                product.current_stock = float(product.current_stock) - float(sale_item.quantity)
                product.save()
        
        if instance.sale_type == 'uniforme':
            all_delivered = instance.items.count() > 0 and all(
                i.item_status == 'entregue' for i in instance.items.all()
            )
            instance.status = 'liquidado' if all_delivered else 'em_producao'
            instance.save()
        
        return instance


class StockMovementSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source='product.name', read_only=True)
    product_code = serializers.CharField(source='product.code', read_only=True)
    
    class Meta:
        model = StockMovement
        fields = [
            'id', 'product', 'product_name', 'product_code', 'movement_type',
            'quantity', 'unit_price', 'total_price', 'reference_type',
            'reference_id', 'notes', 'created_at'
        ]
        read_only_fields = ['id', 'total_price', 'created_at']


class CompanySerializer(serializers.ModelSerializer):
    logo_url = serializers.SerializerMethodField()
    
    class Meta:
        model = Company
        fields = [
            'id', 'razao_social', 'nome_fantasia', 'cnpj', 'inscricao_estadual',
            'cep', 'street', 'number', 'complement',
            'neighborhood', 'city', 'state', 'phone', 'email', 'website',
            'responsavel', 'logo', 'logo_url', 'active', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'logo_url', 'created_at', 'updated_at']
    
    def get_logo_url(self, obj):
        if obj.logo:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.logo.url)
            return obj.logo.url
        return None
